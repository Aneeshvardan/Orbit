import Foundation

// Only route unrestricted commands after an explicit wake word.
enum Interrupt {
    static func words(_ text:String)->String {
        let parts=text.lowercased().split(whereSeparator:{!$0.isLetter && !$0.isNumber})
            .joined(separator:" ")
        return (" "+parts+" ").replacingOccurrences(of:" or bit ",with:" orbit ").trimmingCharacters(in:.whitespaces)
    }
    static func startsWithWake(_ text:String)->Bool {
        let command=words(text)+" "
        return ["orbit ","hey orbit ","hello orbit ","ok orbit ","okay orbit ","hi orbit "].contains { command.hasPrefix($0) }
    }
    static func phrase(_ input:String, playback:String, conversation:Bool=false)->String? {
        let text=words(input)
        let output=" "+words(playback)+" "
        let tokens=text.split(separator:" ")
        // Unaddressed questions are returned without a wake word. The UI routes
        // these only to conversation, never to the Mac command dispatcher.
        if conversation && !tokens.contains("orbit") && !text.isEmpty {
            guard !output.contains(" "+text+" ") else{return nil}
            var request=text
            // Remove recognized speaker bleed even in long uninterrupted replies.
            // Keep the opener if it overlaps the final word in the echo.
            if tokens.count>1 {
                var lo=0,hi=tokens.count-1
                while lo<hi {
                    let n=(lo+hi+1)/2
                    if output.contains(" "+tokens.prefix(n).joined(separator:" ")+" "){lo=n}
                    else {hi=n-1}
                }
                if lo>0 && ["what","when","which","where","why","how","can","could","would","is","are","do","does"].contains(tokens[lo-1]) {lo-=1}
                request=tokens.dropFirst(lo).joined(separator:" ")
            }
            let cue=request.replacingOccurrences(of:"^(?:(?:okay|ok|so|please|well|hey|um|actually|but|and) )+",with:"",options:.regularExpression)
                .replacingOccurrences(of:" please$",with:"",options:.regularExpression)
            guard !cue.isEmpty && !output.contains(" "+cue+" ") else{return nil}
            switch cue {
            case "stop","stop talking","stop speaking","hold on","pause","wait","wait a second","let me speak":return "orbit stop"
            case "why","how so","say more","go on","simpler","slow down":return cue
            default:break
            }
            let parts=cue.split(separator:" ")
            guard parts.count>=2 else{return nil}
            let opener=String(parts[0])
            let question=["what","why","when","where","which","who","whose","how","can","could","would","will","should","does","do","did","is","are","was","were","has","have","explain","compare","describe","clarify","summarize","simplify","elaborate"]
            let prompt=["tell me","give me","show me","make it","make that","help me","i mean","i meant","i don t","i didn t","i want","i need","no i","in simpler","in other","instead of","let s","wait what","wait can","hold on"]
            if question.contains(opener) || prompt.contains(where:{cue==$0 || cue.hasPrefix($0+" ")}) {
                return cue
            }
            return nil
        }
        guard let i=tokens.lastIndex(of:"orbit") else{return nil}
        let before=tokens[..<i].suffix(3).joined(separator:" ")
        let isBreak=before=="take a break"
        let phrase=isBreak ? "take a break orbit" : tokens[i...].joined(separator:" ")
        if output.contains(" "+phrase+" ") {return nil}
        // Words picked up before the wake word must come from speaker bleed
        // or a greeting. Don't interrupt on a colleague mentioning the name.
        if !isBreak && i>0 && !["hey","hi","hello","okay","ok"].contains(String(tokens[i-1])) {
            guard output.contains(" "+String(tokens[i-1])+" ") else{return nil}
        }
        return phrase
    }
}
