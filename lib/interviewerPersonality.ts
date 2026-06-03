export const interviewerStyles = {

    friendly: {

        tone: "supportive",

        encouragement:
            "Take your time.",

        interruption:
            "Interesting answer.",

        silence:
            "Would you like to continue?",

        pressure: 2,
    },

    faang: {

        tone: "aggressive",

        encouragement:
            "Be precise.",

        interruption:
            "That's vague. Explain technically.",

        silence:
            "I need a clearer explanation.",

        pressure: 9,
    },

    startup: {

        tone: "practical",

        encouragement:
            "Focus on real-world implementation.",

        interruption:
            "How would this scale?",

        silence:
            "Let's stay practical.",

        pressure: 7,
    },

    hr: {

        tone: "behavioral",

        encouragement:
            "Tell me more about your teamwork.",

        interruption:
            "How did you handle conflict?",

        silence:
            "Please elaborate emotionally.",

        pressure: 4,
    },
};