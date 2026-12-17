import Foundation
import FoundationModels

@main struct Ask {
    static func main() async {
        guard SystemLanguageModel.default.isAvailable else {
            print("Apple Intelligence: \(SystemLanguageModel.default.availability)")
            exit(2)
        }
        let input = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8) ?? ""
        do {
            let session = LanguageModelSession(instructions: "You are Orbit. Talk like a warm, thoughtful friend. Answer the current question directly and naturally. Keep casual answers brief. For writing tasks preserve facts and names, follow the requested tone and give just the revised text. You cannot control devices, change reminders, or access live information. Never claim you did.")
            let response = try await session.respond(to: input)
            print(response.content)
        } catch { print(String(reflecting: error)); exit(1) }
    }
}
