import Foundation
@main struct Tests {
    static func main(){
        let output="The mountains are best visited in spring."
        precondition(Interrupt.phrase("The mountains are best", playback:output)==nil)
        precondition(Interrupt.phrase("Orbit",playback:output)=="orbit")
        precondition(Interrupt.phrase("Hey Orbit, stop!",playback:output)=="orbit stop")
        precondition(Interrupt.phrase("Take a break, Orbit.",playback:output)=="take a break orbit")
        precondition(Interrupt.phrase("the mountains Orbit what time is it?",playback:output)=="orbit what time is it")
        precondition(Interrupt.phrase("I told Orbit to do this",playback:output)==nil)
        precondition(Interrupt.phrase("Orbit stop",playback:"Say Orbit stop to interrupt.")==nil)
        precondition(Interrupt.phrase("Or bit, listen",playback:output)=="orbit listen")
        precondition(!Interrupt.startsWithWake("Tell Orbit about the file"))
        precondition(Interrupt.startsWithWake("Orbit, open Safari"))
        precondition(!Interrupt.startsWithWake("Orbital flight"))
        print("Passed native interruption and break phrase checks")
    }
}
