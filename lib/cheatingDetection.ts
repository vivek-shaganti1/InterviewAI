export function detectCheating({
    tabSwitches,
    eyeContact,
    fillerCount,
    silenceCount,
}: any) {

    let risk = "Low";

    if (
        tabSwitches > 2 ||
        eyeContact < 40
    ) {
        risk = "Medium";
    }

    if (
        tabSwitches > 5 ||
        silenceCount > 5
    ) {
        risk = "High";
    }

    return risk;
}