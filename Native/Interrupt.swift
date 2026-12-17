import Foundation

// Compare recognition with the answer being spoken. Only explicit wake/break
// phrases may interrupt. Never treat unaddressed speech as a new instruction.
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
    static func phrase(_ input:String, playback:String)->String? {
        let text=words(input)
        let output=" "+words(playback)+" "
        let tokens=text.split(separator:" ")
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
