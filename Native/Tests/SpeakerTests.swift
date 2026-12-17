import Foundation
@main struct SpeakerTests {
    static func testSignal(_ fundamental: Double, gain: Double = 1.0, rate: Double = 16000)->[Float] {
        var out=[Float]()
        for i in 0..<Int(rate) {
            let phase=Double(i)*2*Double.pi*fundamental/rate
            out.append(Float((sin(phase)+0.5*sin(phase*2)+0.3*sin(phase*3))*0.2*gain))
        }
        return out
    }
    static func main(){
        precondition(SpeakerProfile.describe([Float](repeating:0,count:16000),16000)==nil)
        let base=SpeakerProfile.describe(testSignal(118),16000)!
        let near=SpeakerProfile.describe(testSignal(118,gain:0.45),16000)!
        let other=SpeakerProfile.describe(testSignal(260),16000)!
        let profile=[base,base,near]
        print("Same signal, different level:",SpeakerProfile.distance(base,near),"Other pitch:",SpeakerProfile.distance(base,other))
        precondition(SpeakerProfile.matches(near,profile))
        precondition(!SpeakerProfile.matches(other,profile))
        precondition(!SpeakerProfile.matches(near,[]))
        print("Synthetic audio checks passed")
    }
}
