export default function Loading() {
    return (
        <div className="flex items-center justify-center min-h-[50vh]">
            <div className="flex flex-col items-center gap-4">
                <div className="w-8 h-8 border-4 border-accent-green/20 border-t-accent-green rounded-full animate-spin"></div>
                <div className="text-sm font-bold text-brand-fg/50 uppercase tracking-widest animate-pulse">Loading Rooms...</div>
            </div>
        </div>
    );
}
