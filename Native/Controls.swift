import AppKit
import IOKit.ps

@MainActor extension Orbit {
    func appList() -> [String:URL] {
        let fm=FileManager.default
        var result=[String:URL]()
        for folder in ["/System/Applications","/System/Applications/Utilities","/Applications","/Applications/Utilities",fm.homeDirectoryForCurrentUser.appendingPathComponent("Applications").path] {
            let urls=(try? fm.contentsOfDirectory(at:URL(fileURLWithPath:folder),includingPropertiesForKeys:nil,options:.skipsHiddenFiles)) ?? []
            for url in urls where url.pathExtension=="app" {
                let name=url.deletingPathExtension().lastPathComponent
                if result[name]==nil {result[name]=url}
            }
        }
        result["Finder"]=URL(fileURLWithPath:"/System/Library/CoreServices/Finder.app")
        return result
    }
    func runControl(_ action:String,_ value:String) async ->String{
        let workspace=NSWorkspace.shared
        switch action {
        case "launchApp":
            guard let url=appList()[value] else{return "I couldn’t find that application."}
            if url.standardizedFileURL==Bundle.main.bundleURL.standardizedFileURL {show();return "Here I am."}
            do {
                _ = try await workspace.openApplication(at:url,configuration:NSWorkspace.OpenConfiguration())
                return "Opened "+value+"."
            }catch{return "I couldn’t open "+value+"."}
        case "running":
            let names=workspace.runningApplications.filter{$0.activationPolicy == .regular}.compactMap{$0.localizedName}.sorted()
            return names.isEmpty ? "No other apps are open.":"Open apps include "+names.prefix(12).joined(separator:", ")+"."
        case "front":
            return "The active app is "+(workspace.frontmostApplication?.localizedName ?? "unknown")+"."
        case "folder":
            let folders:[String:FileManager.SearchPathDirectory]=["downloads":.downloadsDirectory,"desktop":.desktopDirectory,"documents":.documentDirectory,"pictures":.picturesDirectory,"movies":.moviesDirectory,"music":.musicDirectory]
            guard let key=folders[value],let folder=FileManager.default.urls(for:key,in:.userDomainMask).first else{return "Folder unavailable."}
            return workspace.open(folder) ? "Opened "+value+".":"Couldn’t open that folder."
        case "battery":
            if let blob=IOPSCopyPowerSourcesInfo()?.takeRetainedValue(),
               let sources=IOPSCopyPowerSourcesList(blob)?.takeRetainedValue() as? [CFTypeRef] {
                for source in sources {
                    if let details=IOPSGetPowerSourceDescription(blob,source)?.takeUnretainedValue() as? [String:Any],
                       let level=details["Current Capacity"] as? Int,let max=details["Max Capacity"] as? Int,max>0 {
                        let charging=(details["Is Charging"] as? Bool)==true
                        return "Battery is at \(100*level/max) percent"+(charging ? " and charging.":".")
                    }
                }
            }
            return "I couldn’t read the battery level."
        case "volume":
            let script:String
            switch value {
            case "mute":script="set volume with output muted"
            case "unmute":script="set volume without output muted"
            case "read":script="return output volume of (get volume settings)"
            default:
                guard let percent=Int(value),(0...100).contains(percent) else{return "Choose a volume between zero and one hundred."}
                script="set volume output volume \(percent)"
            }
            var error:NSDictionary?
            let result=NSAppleScript(source:script)?.executeAndReturnError(&error)
            if error != nil {return "This audio device may not support volume control."}
            if value=="read" {return "Volume is \(result?.int32Value ?? 0) percent."}
            return value=="mute" ? "Muted.":value=="unmute" ? "Sound is back on.":"Volume set to "+value+" percent."
        case "shortcut":
            guard !value.isEmpty && value.count<=100 else{return "Choose a saved shortcut name."}
            var components=URLComponents(string:"shortcuts://run-shortcut")
            components?.queryItems=[URLQueryItem(name:"name",value:value)]
            guard let url=components?.url,workspace.open(url) else{return "I couldn’t reach Shortcuts."}
            return "Sent "+value+" to Shortcuts."
        case "webSearch":
            guard !value.isEmpty && value.count<=500 else{return "Please give me a shorter search."}
            var components=URLComponents(string:"https://duckduckgo.com/")
            components?.queryItems=[URLQueryItem(name:"q",value:value)]
            guard let url=components?.url,workspace.open(url) else{return "I couldn’t open the browser."}
            return "Your search is open."
        default:return "Unsupported control."
        }
    }
}
