export function analyzeStress({

    fillerCount,

    speechPace,

    eyeContact,

    confidence,

}: any) {

    let stress = 0;

    stress += fillerCount * 2;

    if (
        speechPace === "Fast"
    ) {

        stress += 20;
    }

    if (
        eyeContact < 50
    ) {

        stress += 25;
    }

    if (
        confidence === "Nervous"
    ) {

        stress += 30;
    }

    if (stress > 80) {

        return "High";
    }

    if (stress > 50) {

        return "Medium";
    }

    return "Low";
}