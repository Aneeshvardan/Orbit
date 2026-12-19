import Speech
import AVFoundation

// Audio callbacks run off the main actor. The tap stays installed between requests.
private final class AudioFeed: @unchecked Sendable {
    let ring=VoiceRing()
    private let lock = NSLock()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var lastBuffer: TimeInterval = 0
    func route(_ next:SFSpeechAudioBufferRecognitionRequest?){
        lock.withLock { request=next }
    }
    func receive(_ buffer: AVAudioPCMBuffer){
        let sink=lock.withLock {
            lastBuffer=ProcessInfo.processInfo.systemUptime
            return request
        }
        if sink != nil {ring.append(buffer)}
        sink?.append(buffer)
    }
    var recent: Bool {
        lock.withLock { ProcessInfo.processInfo.systemUptime-lastBuffer < 5 }
    }
}

@MainActor final class Ear {
    private let feed=AudioFeed()
    private var activity:NSObjectProtocol?
    private var startedAt=Date.distantPast
    private var expectRestart=Date.distantPast
    var dictating=false
    var pauseSeconds=1.6
    var enrolling=false
    var enrollment=[[Double]]()
    var profile=UserDefaults.standard.array(forKey:SpeakerProfile.key) as? [[Double]] ?? []
    var matchVoice=UserDefaults.standard.bool(forKey:"voiceFilter")
    func voiceControl(_ cmd:String)->String {
        let prefs=UserDefaults.standard
        switch cmd {
        case "enroll":
            guard wanted && !muted && engine.isRunning && playback==nil else{return "Start Hands-free outside a meeting and wait for the microphone."}
            enrolling=true;enrollment=[];later(0.1,reset:false)
            return "enrolling"
        case "cancel":enrolling=false;enrollment=[]
        case "delete":
            profile=[];enrolling=false;enrollment=[];matchVoice=false
            prefs.removeObject(forKey:SpeakerProfile.key)
        case "off":matchVoice=false
        case "on":matchVoice=profile.count>=3
        default:break
        }
        prefs.set(matchVoice,forKey:"voiceFilter")
        feed.ring.reset(matchVoice || enrolling)
        return profile.count<3 ? "empty":matchVoice ? "on":"off"
    }
    private func acceptVoice(_ words:String)->Bool {
        guard enrolling || matchVoice else{return true}
        guard let vector=feed.ring.features() else{
            if enrolling {event("profile","retry")}
            return false
        }
        if enrolling {
            let expected=["morning","calendar","tomorrow"]
            let tokens=Interrupt.words(words).split(separator:" ").map(String.init)
            guard tokens.count>=4,tokens.contains(expected[enrollment.count]) else{event("profile","retry");return false}
            enrollment.append(vector)
            if enrollment.count==3{
                profile=enrollment;enrolling=false;enrollment=[]
                UserDefaults.standard.set(profile,forKey:SpeakerProfile.key)
                matchVoice=true;UserDefaults.standard.set(true,forKey:"voiceFilter")
                event("profile","saved")
            }else {event("profile",String(enrollment.count))}
            return false
        }
        return SpeakerProfile.matches(vector,profile)
    }
    var event: (String, String) -> Void = {_,_ in}
    var locale = "en-IN"
    var wanted = false
    var muted = false
    private let engine = AVAudioEngine()
    private var task: SFSpeechRecognitionTask?
    private var recognizer: SFSpeechRecognizer?
    private var tapped = false
    private var cycle = 0
    private var silence: Timer?
    private var rollover: Timer?
    private var restart: Timer?
    private var transcript = ""
    private var failures = 0
    private var requesting = false
    func enable() {
        wanted=true
        if AVCaptureDevice.authorizationStatus(for:.audio) == .authorized && SFSpeechRecognizer.authorizationStatus() == .authorized {
            begin();return
        }
        guard !requesting else { return }
        requesting=true
        Task {
            let mic = await AVCaptureDevice.requestAccess(for:.audio)
            let name = Bundle.main.object(forInfoDictionaryKey:"CFBundleDisplayName") as? String ?? "Orbit"
            guard wanted && mic else {
                requesting=false
                if wanted { fail("Microphone access unavailable. In System Settings → Privacy & Security → Microphone, enable "+name+" and reopen the app.") }
                return
            }
            let permission = await withCheckedContinuation { cont in
                SFSpeechRecognizer.requestAuthorization { cont.resume(returning:$0) }
            }
            requesting=false
            guard wanted else {return}
            guard permission == .authorized else { fail("In System Settings → Privacy & Security → Speech Recognition, enable "+name+" and reopen the app.");return }
            begin()
        }
    }
    private func endPhrase(){
        cycle += 1
        silence?.invalidate();rollover?.invalidate();restart?.invalidate()
        feed.route(nil)
        if enrolling || matchVoice {feed.ring.reset(false)}
        task?.cancel();task=nil;recognizer=nil;transcript=""
    }
    func halt(){
        endPhrase()
        if engine.isRunning {engine.stop()}
        if tapped {engine.inputNode.removeTap(onBus:0);tapped=false}
        if let activity {ProcessInfo.processInfo.endActivity(activity);self.activity=nil}
    }
    // Keep the recognizer available for wake-word interruptions during speech.
    var playback:String?
    private var interruptedOutput:String?
    private var conversation=false
    func startPlayback(_ text:String, conversation:Bool){
        self.conversation=conversation
        playback=text
        interruptedOutput=nil
        if wanted && !muted {later(0.04,reset:false)}
    }
    func endPlayback(){
        playback=nil;interruptedOutput=nil
    }
    private func handlePartial(_ text:String){
        guard let output=playback,Interrupt.phrase(text,playback:output,conversation:conversation) != nil else{return}
        if matchVoice {
            guard let sample=feed.ring.features(),SpeakerProfile.matches(sample,profile) else{return}
        }
        interruptedOutput=output
        playback=nil
        event("interrupt","")
    }
    func stop(){wanted=false;interruptedOutput=nil;halt();if enrolling {_ = voiceControl("cancel");event("profile","cancelled")}}
    func fail(_ reason:String){stop();event("error",reason)}
    func later(_ delay:Double, reset:Bool=true){
        if reset {halt()} else {endPhrase()}
        guard wanted && !muted else{return}
        let token=cycle
        expectRestart=Date().addingTimeInterval(delay+1)
        let t=Timer(timeInterval:delay,repeats:false){[weak self] _ in
            Task { @MainActor in if self?.cycle==token {self?.begin()} }
        }
        restart=t
        RunLoop.main.add(t,forMode:.common)
    }
    func checkHealth(){
        guard wanted && !requesting && !muted && Date()>expectRestart else{return}
        if !engine.isRunning || task==nil || task?.state == .completed ||
            (Date().timeIntervalSince(startedAt)>6 && !feed.recent) {
            event("retry","Restoring the microphone…")
            later(0.25)
        }
    }
    func begin(){
        guard wanted && !muted && !requesting else{return}
        if engine.isRunning {endPhrase()} else {halt()}
        if activity==nil {
            activity=ProcessInfo.processInfo.beginActivity(options:.userInitiatedAllowingIdleSystemSleep,reason:"Listening for Orbit on this Mac")
        }
        let token=cycle
        let languages=[locale,"en-US","en-GB","en-IN"]
        guard let recognizer=languages.compactMap({SFSpeechRecognizer(locale:Locale(identifier:$0))}).first(where:{$0.supportsOnDeviceRecognition}) else {
            fail("No installed English on-device recognizer. Enable English Dictation in System Settings → Keyboard and retry.");return
        }
        self.recognizer=recognizer
        let req=SFSpeechAudioBufferRecognitionRequest()
        req.requiresOnDeviceRecognition=true
        req.shouldReportPartialResults=true
        req.contextualStrings=["Orbit","Hey Orbit","Take a break Orbit","Orbit stop"]
        if enrolling || matchVoice {feed.ring.reset(true)}
        feed.route(req)
        if !tapped {
            let input=engine.inputNode
            let format=input.outputFormat(forBus:0)
            guard format.sampleRate>0 && format.channelCount>0 else {event("retry","Waiting for a microphone");later(4);return}
            let sink=feed
            input.installTap(onBus:0,bufferSize:1024,format:format){buffer,_ in sink.receive(buffer)}
            tapped=true
            do {engine.prepare();try engine.start();startedAt=Date()}
            catch {event("retry","Microphone unavailable. Retrying…");later(4);return}
        }
        let started=Date()
        task=recognizer.recognitionTask(with:req){[weak self] result,err in
            let text=result?.bestTranscription.formattedString
            let ended=result?.isFinal == true || err != nil
            Task { @MainActor in
                guard let self,self.cycle==token else{return}
                if let text,!text.isEmpty,text != self.transcript {
                    self.transcript=text;self.failures=0
                    if self.dictating && self.playback==nil {self.event("noteActivity","")}
                    self.handlePartial(text)
                    self.silence?.invalidate()
                    let wakeOnly=["orbit","hey orbit","or bit","take a break orbit","orbit stop","orbit listen"].contains(text.lowercased().trimmingCharacters(in:.punctuationCharacters))
                    self.silence=Timer.scheduledTimer(withTimeInterval:wakeOnly ? 0.85:self.pauseSeconds,repeats:false){[weak self] _ in
                        Task { @MainActor in if self?.transcript==text {self?.finish(token)} }
                    }
                }
                if ended {
                    if self.transcript.isEmpty && Date().timeIntervalSince(started)<2 {
                        self.failures+=1
                        self.event("retry","Speech service unavailable. Retrying locally…")
                        self.later(min(30,Double(self.failures)*2))
                    } else { self.finish(token) }
                }
            }
        }
        rollover=Timer.scheduledTimer(withTimeInterval:53,repeats:false){[weak self] _ in
            Task { @MainActor in self?.finish(token) }
        }
        event("ready",recognizer.locale.identifier)
    }
    func finish(_ token:Int){
        guard token==cycle else{return}
        let words=transcript
        let accepted=playback==nil && !words.isEmpty && acceptVoice(words)
        let previous=interruptedOutput
        interruptedOutput=nil
        later(0.08,reset:false)
        guard accepted else{return}
        if let previous {
            if let phrase=Interrupt.phrase(words,playback:previous,conversation:conversation){event("interruptedWords",phrase)}
        } else { event("words",words) }
    }
}
