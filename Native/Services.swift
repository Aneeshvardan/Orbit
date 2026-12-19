import Cocoa
import CoreAudio
import EventKit
import Vision
import ScreenCaptureKit

enum LocalServices {
    static func microphoneClient() -> String? {
        func address(_ selector: AudioObjectPropertySelector)->AudioObjectPropertyAddress {
            AudioObjectPropertyAddress(mSelector:selector,mScope:kAudioObjectPropertyScopeGlobal,mElement:kAudioObjectPropertyElementMain)
        }
        func read(_ id:AudioObjectID,_ selector:AudioObjectPropertySelector)->UInt32 {
            var key=address(selector),result:UInt32=0,size:UInt32=4
            return AudioObjectGetPropertyData(id,&key,0,nil,&size,&result)==noErr ? result:0
        }
        var key=address(kAudioHardwarePropertyProcessObjectList),size:UInt32=0
        let system=AudioObjectID(kAudioObjectSystemObject)
        guard AudioObjectGetPropertyDataSize(system,&key,0,nil,&size)==noErr,size>0 else{return nil}
        var ids=[AudioObjectID](repeating:0,count:Int(size)/4)
        guard AudioObjectGetPropertyData(system,&key,0,nil,&size,&ids)==noErr else{return nil}
        for id in ids where read(id,kAudioProcessPropertyIsRunningInput)>0 {
            let pid=pid_t(bitPattern:read(id,kAudioProcessPropertyPID))
            guard pid>0,pid != getpid(),let app=NSRunningApplication(processIdentifier:pid) else{continue}
            let name=app.localizedName ?? ""
            let desc=(name+" "+(app.bundleIdentifier ?? "")).lowercased()
            if ["zoom","teams","webex","facetime","discord","slack","skype","chrome","firefox","safari","webkit","brave","msedge","whatsapp","telegram","arc.helper","meet","signal","around.co","vivaldi"].contains(where:desc.contains){
                return name.isEmpty ? "Calling app":name
            }
        }
        return nil
    }

    @MainActor static func agenda(tomorrow:Bool=false) async ->String {
        let store=EKEventStore()
        do {
            guard try await store.requestFullAccessToEvents() else{return "Calendar access is off."}
            let cal=Calendar.current
            let now=tomorrow ? cal.startOfDay(for:cal.date(byAdding:.day,value:1,to:Date())!) : Date()
            guard let end=cal.date(byAdding:.day,value:1,to:cal.startOfDay(for:now)) else{return ""}
            let predicate=store.predicateForEvents(withStart:now,end:end,calendars:nil)
            let events=store.events(matching:predicate).filter{$0.status != .canceled && $0.endDate>now}.sorted{$0.startDate<$1.startDate}
            if events.isEmpty{return tomorrow ? "No events tomorrow." : "No more calendar events today."}
            return events.prefix(5).map { item in
                let time=item.isAllDay ? "all day":(item.startDate<now ? "underway":item.startDate.formatted(date:.omitted,time:.shortened))
                return String((item.title ?? "Event").prefix(100))+", "+time
            }.joined(separator:". ")+"."
        }catch{return "Calendar access is unavailable. Check Privacy & Security → Calendars."}
    }

    @MainActor static func readScreen() async ->String {
        guard CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess() else{return "ERROR: Allow screen recording in Privacy & Security, then reopen Orbit."}
        do {
            let point=NSEvent.mouseLocation
            let screen=NSScreen.screens.first(where:{$0.frame.contains(point)}) ?? NSScreen.main
            let id=(screen?.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value ?? CGMainDisplayID()
            let content=try await SCShareableContent.excludingDesktopWindows(false,onScreenWindowsOnly:true)
            guard let display=content.displays.first(where:{$0.displayID==id}) else{return "ERROR: No display available."}
            let own=content.applications.filter{$0.processID==getpid()}
            let filter=SCContentFilter(display:display,excludingApplications:own,exceptingWindows:[])
            let config=SCStreamConfiguration()
            config.width=min(3200,display.width*2)
            config.height=config.width*display.height/max(1,display.width)
            config.showsCursor=false
            let image=try await SCScreenshotManager.captureImage(contentFilter:filter,configuration:config)
            return try await Task.detached {
                let request=VNRecognizeTextRequest()
                request.recognitionLevel = .accurate
                request.usesLanguageCorrection=true
                try VNImageRequestHandler(cgImage:image,options:[:]).perform([request])
                let lines=(request.results ?? []).compactMap{$0.topCandidates(1).first?.string}
                return lines.isEmpty ? "ERROR: No readable text found.":String(lines.joined(separator:"\n").prefix(12000))
            }.value
        }catch{return "ERROR: Screen reading failed. Check macOS Screen Recording permissions."}
    }

#if ORBIT_NONCOMMERCIAL_WEATHER
    static func weather(_ city:String) async ->String {
        guard !city.isEmpty,city.count<=80 else{return "Set your weather city first."}
        func get(_ url:String,_ params:[String:String]) async throws ->[String:Any] {
            var parts=URLComponents(string:url)!
            parts.queryItems=params.map{URLQueryItem(name:$0.key,value:$0.value)}
            guard let target=parts.url else{throw URLError(.badURL)}
            let cfg=URLSessionConfiguration.ephemeral
            cfg.timeoutIntervalForRequest=6;cfg.timeoutIntervalForResource=9
            let session=URLSession(configuration:cfg)
            defer{session.finishTasksAndInvalidate()}
            let (data,response)=try await session.data(from:target)
            guard (response as? HTTPURLResponse)?.statusCode==200,let json=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw URLError(.badServerResponse)}
            return json
        }
        do{
            let lookup=try await get("https://geocoding-api.open-meteo.com/v1/search",["name":city,"count":"1","language":"en"])
            guard let place=(lookup["results"] as? [[String:Any]])?.first,let lat=place["latitude"] as? Double,let lon=place["longitude"] as? Double else{return "City not found."}
            let data=try await get("https://api.open-meteo.com/v1/forecast",["latitude":String(lat),"longitude":String(lon),"timezone":"auto","forecast_days":"1","current":"temperature_2m","daily":"temperature_2m_max,precipitation_probability_max"])
            guard let now=data["current"] as? [String:Any],let temp=now["temperature_2m"] as? Double else{return "Weather unavailable."}
            let daily=data["daily"] as? [String:Any]
            var summary="\(place["name"] as? String ?? city), \(place["country"] as? String ?? "") is at \(Int(temp.rounded())) degrees Celsius."
            if let high=(daily?["temperature_2m_max"] as? [Double])?.first {summary+=" High of \(Int(high.rounded()))."}
            if let rain=(daily?["precipitation_probability_max"] as? [Int])?.first {summary+=" Up to \(rain) percent chance of precipitation."}
            return summary
        }catch{return "Weather unavailable offline."}
    }
#endif
}
