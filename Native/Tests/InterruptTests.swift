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
        let example="Okay can you give me an example"
        precondition(Interrupt.phrase(example,playback:output)==nil)
        precondition(Interrupt.phrase(example,playback:output,conversation:true)=="can you give me an example")
        precondition(Interrupt.phrase("Hold on",playback:output,conversation:true)=="orbit stop")
        precondition(Interrupt.phrase("Open Downloads",playback:output,conversation:true)==nil)
        precondition(Interrupt.phrase("Give me an example",playback:"You can say give me an example.",conversation:true)==nil)
        precondition(Interrupt.phrase("the mountains are best Okay can you give me an example",playback:output,conversation:true)=="can you give me an example")
        for phrase in ["how would this work in a hospital","could you explain using a coin","i meant something simpler","why","what if we use a different approach"] {
            precondition(Interrupt.phrase(phrase,playback:output,conversation:true)==phrase)
            precondition(Interrupt.phrase(phrase,playback:output)==nil)
        }
        let longAnswer=String(repeating:"the mountains are best visited in spring ",count:12)
        precondition(Interrupt.phrase(longAnswer+"how would that work",playback:longAnswer,conversation:true)=="how would that work")
        precondition(Interrupt.phrase("how does it work",playback:"How does it work? Let us see.",conversation:true)==nil)
        precondition(Interrupt.phrase("Sam will meet us tomorrow",playback:output,conversation:true)==nil)
        precondition(Interrupt.phrase("can you open downloads",playback:output,conversation:true)=="can you open downloads")
        print("Passed native interruption and break phrase checks")
    }
}
