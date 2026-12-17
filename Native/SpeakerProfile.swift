import Foundation
import AVFoundation
import Accelerate

// A short, volatile audio ring for opt-in voice matching. Never write PCM to disk.
final class VoiceRing: @unchecked Sendable {
    private let lock=NSLock()
    private var active=false
    private var rate=0.0
    private var samples=[Float](repeating:0,count:48000*10)
    private var index=0,count=0
    func reset(_ enabled:Bool){
        lock.withLock {
            active=enabled;index=0;count=0
            if !enabled {samples.withUnsafeMutableBufferPointer{$0.update(repeating:0)}}
        }
    }
    func append(_ buffer:AVAudioPCMBuffer){
        guard let data=buffer.floatChannelData?[0] else{return}
        lock.withLock {
            guard active else{return}
            rate=buffer.format.sampleRate
            var offset=0
            while offset<Int(buffer.frameLength){
                let length=min(samples.count-index,Int(buffer.frameLength)-offset)
                samples.withUnsafeMutableBufferPointer{$0.baseAddress!.advanced(by:index).update(from:data.advanced(by:offset),count:length)}
                index=(index+length)%samples.count;count=min(count+length,samples.count);offset+=length
            }
        }
    }
    func features()->[Double]?{
        let (wave,hz)=lock.withLock {()->([Float],Double) in
            let n=min(count,Int(rate*8)),start=(index+samples.count-n)%samples.count
            let audio=start+n<=samples.count ? Array(samples[start..<(start+n)]) : Array(samples[start...])+Array(samples[..<(n+start-samples.count)])
            return (audio,rate)
        }
        return SpeakerProfile.describe(wave,hz)
    }
}

enum SpeakerProfile {
    static let key="voiceProfileV1"
    static func describe(_ signal:[Float],_ rate:Double)->[Double]?{
        guard rate>=8000,signal.count>Int(rate*0.24) else{return nil}
        let strideHz=rate/8000
        var x=[Float]()
        for j in 0..<Int(Double(signal.count)/strideHz){
            let a=Int(Double(j)*strideHz),b=min(signal.count,Int(Double(j+1)*strideHz))
            var sample:Float=0
            for k in a..<b {sample+=signal[k]}
            x.append(sample/Float(max(1,b-a)))
        }
        let width=256
        var powers=[(Int,Float)]()
        for start in stride(from:0,through:x.count-width,by:160){
            var energy:Float=0
            for i in start..<start+width {energy+=x[i]*x[i]}
            powers.append((start,energy))
        }
        guard let peak=powers.map({$0.1}).max(),peak>0.0001 else{return nil}
        let frequencies=(0..<20).map{ 100.0*pow(36.0,Double($0)/19) }
        let coeff=frequencies.map{Float(2*cos(2*Double.pi*$0/8000))}
        let window=(0..<width).map{Float(0.54-0.46*cos(2*Double.pi*Double($0)/255))}
        var features=[[Double]](),pitches=[Double]()
        for (start,energy) in powers where energy>peak*0.035 {
            let frame=Array(x[start..<(start+width)])
            var best:Float=0,period=0
            frame.withUnsafeBufferPointer{ptr in
                let p=ptr.baseAddress!
                var first:Float=0
                vDSP_svesq(p,1,&first,144)
                for lag in 20...110 {
                    var dot:Float=0,second:Float=0
                    vDSP_dotpr(p,1,p+lag,1,&dot,144)
                    vDSP_svesq(p+lag,1,&second,144)
                    let score=dot/sqrt(max(1e-14,first*second))-Float(lag)*0.0009
                    if score>best {best=score;period=lag}
                }
            }
            guard best>0.46 else{continue}
            pitches.append(log(8000/Double(period)))
            let tapered=zip(frame,window).map(*)
            let bands=coeff.map { c->Double in
                var y1:Float=0,y2:Float=0
                for sample in tapered {let y=sample+c*y1-y2;y2=y1;y1=y}
                return log(Double(max(1e-9,y1*y1+y2*y2-c*y1*y2)))
            }
            var cepstrum=[Double]()
            for n in 1...10 {
                var value=0.0
                for i in bands.indices {value+=bands[i]*cos(Double.pi*Double(n)*(Double(i)+0.5)/20)}
                cepstrum.append(value/20)
            }
            features.append(cepstrum)
        }
        guard pitches.count>=5 else{return nil}
        pitches.sort()
        var summary=[pitches[pitches.count/2]]
        for n in 0..<10 {
            let values=features.map{$0[n]}.sorted()
            summary.append(values[values.count/2])
        }
        return summary
    }
    static func distance(_ a:[Double],_ b:[Double])->Double{
        guard a.count==11,b.count==11 else{return 100}
        var d=0.0
        for i in 1...10 {d+=pow(a[i]-b[i],2)}
        return sqrt(d/10)+0.72*abs(a[0]-b[0])
    }
    static func matches(_ sample:[Double],_ profile:[[Double]])->Bool{
        guard profile.count>=3 else{return false}
        let variation=profile.indices.map{distance(profile[$0],profile[($0+1)%profile.count])}.sorted()
        let threshold=min(0.65,max(0.34,variation[variation.count/2]*1.45))
        let distances=profile.map{distance(sample,$0)}.sorted()
        return distances[0]*0.65+distances[1]*0.35<=threshold
    }
}
