import Foundation
import EventKit
struct Entry: Decodable {
    let id: String
    let title: String
    let time: Double?
    let done: Bool
}
@main struct Bridge {
    static func main() async {
        do {
            let input = try JSONDecoder().decode(Entry.self, from: FileHandle.standardInput.readDataToEndOfFile())
            let store = EKEventStore()
            guard try await store.requestFullAccessToReminders() else {
                print("Allow Reminders in System Settings → Privacy & Security → Reminders.")
                return
            }
            let marker = "Orbit task " + input.id
            let directory = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Orbit Preview")
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            guard UUID(uuidString: input.id) != nil else { return }
            let path = directory.appendingPathComponent(input.id)
            let key = try? String(contentsOf:path,encoding:.utf8)
            let reminder: EKReminder
            if let key, let existing = store.calendarItem(withIdentifier:key) as? EKReminder, existing.notes == marker {
                reminder = existing
            } else {
                guard !input.done && input.time != nil else { print("OK");return }
                guard let list = store.defaultCalendarForNewReminders() else {
                    print("Set a default list in Apple Reminders first.");return
                }
                reminder = EKReminder(eventStore: store)
                reminder.calendar = list
                reminder.notes = marker
            }
            reminder.title = input.title
            reminder.isCompleted = input.done
            reminder.alarms = []
            if !input.done, let seconds = input.time {
                let date = Date(timeIntervalSince1970:seconds)
                reminder.dueDateComponents = Calendar.current.dateComponents([.year,.month,.day,.hour,.minute,.second], from:date)
                reminder.addAlarm(EKAlarm(absoluteDate:date))
            }
            try store.save(reminder, commit:true)
            try reminder.calendarItemIdentifier.write(to:path,atomically:true,encoding:.utf8)
            print("OK")
        } catch { print("Reminders: " + error.localizedDescription) }
    }
}
