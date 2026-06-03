export default function Loading() {
    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 animate-pulse">
            <div className="h-8 w-64 bg-white/5 rounded-xl" />
            <div className="h-4 w-96 bg-white/5 rounded-lg" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-64 bg-white/5 rounded-3xl border border-white/5" />
                ))}
            </div>
        </div>
    );
}
