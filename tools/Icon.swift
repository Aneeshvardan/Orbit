import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers
let base=URL(fileURLWithPath:CommandLine.arguments[1])
let space=CGColorSpaceCreateDeviceRGB()
func color(_ r:CGFloat,_ g:CGFloat,_ b:CGFloat)->CGColor {CGColor(red:r,green:g,blue:b,alpha:1)}
func icon(_ size:Int,_ filename:String,_ pad:CGFloat){
    let c=CGContext(data:nil,width:size,height:size,bitsPerComponent:8,bytesPerRow:0,space:space,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    c.scaleBy(x:CGFloat(size)/1024,y:CGFloat(size)/1024)
    c.translateBy(x:512,y:512)
    let w=512-pad
    let rect=CGRect(x:-w,y:-w,width:2*w,height:2*w)
    let path=CGPath(roundedRect:rect,cornerWidth:pad==0 ? 0:190,cornerHeight:pad==0 ? 0:190,transform:nil)
    c.addPath(path);c.clip()
    let grad=CGGradient(colorsSpace:space,colors:[color(0.08,0.27,0.32),color(0.02,0.04,0.13)] as CFArray,locations:nil)!
    c.drawLinearGradient(grad,start:CGPoint(x:-360,y:445),end:CGPoint(x:280,y:-430),options:[.drawsAfterEndLocation,.drawsBeforeStartLocation])
    c.rotate(by:0.49)
    let mint=color(0.55,1,0.9)
    c.setStrokeColor(mint);c.setLineWidth(43)
    c.strokeEllipse(in:CGRect(x:-236,y:-236,width:472,height:472))
    c.setLineWidth(26)
    c.strokeEllipse(in:CGRect(x:-382,y:-106,width:764,height:212))
    c.setFillColor(mint);c.fillEllipse(in:CGRect(x:264,y:17,width:88,height:88))
    c.setFillColor(color(0.97,0.98,1));c.fillEllipse(in:CGRect(x:-49,y:-49,width:98,height:98))
    let dest=CGImageDestinationCreateWithURL(base.appendingPathComponent(filename) as CFURL,UTType.png.identifier as CFString,1,nil)!
    CGImageDestinationAddImage(dest,c.makeImage()!,nil);precondition(CGImageDestinationFinalize(dest))
}
for n in [16,32,128,256,512]{
    icon(n,"icon_\(n)x\(n).png",86)
    icon(n*2,"icon_\(n)x\(n)@2x.png",86)
}
for n in [180,192,512] {icon(n,"../phone-\(n).png",0)}
