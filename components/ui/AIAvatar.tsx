export default function AIAvatar({
    mood,
}: any) {

    return (

        <div className="flex items-center gap-4 rounded-3xl border border-[var(--border)] p-4">

            <div className="h-20 w-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 animate-pulse" />

            <div>

                <h2 className="text-xl font-semibold">
                    AI Interviewer
                </h2>

                <p className="text-sm text-[var(--muted)]">
                    Mood: {mood}
                </p>

            </div>

        </div>
    );
}