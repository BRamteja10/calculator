
const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const historyList = document.getElementById("historyList");
const angleMode = document.getElementById("angleMode");
const memoryStatus = document.getElementById("memoryStatus");

let expression = "";
let memory = 0;
let isDegree = true;
let justCalculated = false;

let history = [];

try {
    const savedHistory = JSON.parse(
        localStorage.getItem("calculatorHistory") || "[]"
    );
    history = Array.isArray(savedHistory) ? savedHistory : [];
} catch {
    history = [];
}

// DISPLAY
function updateDisplay() {
    expressionDisplay.textContent = expression || "0";
    angleMode.textContent = isDegree ? "DEG" : "RAD";
    memoryStatus.textContent = memory !== 0 ? "M" : "";
}

function formatNumber(number) {
    if (!Number.isFinite(number)) {
        throw new Error("Invalid calculation");
    }

    if (Object.is(number, -0)) number = 0;
    return Number(number.toPrecision(12)).toString();
}

// CALCULATION ENGINE
function calculateExpression(input) {
    let code = input
        .replace(/π/g, "pi")
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/−/g, "-")
        .replace(/\^/g, "**")
        .replace(/(\d+(?:\.\d*)?|\.\d+)%/g, "($1/100)")
        .replace(/\bpi\b/g, "Math.PI")
        .replace(/\be\b/g, "Math.E");

    const factor = isDegree ? "Math.PI/180" : "1";

    code = code
        .replace(/\basin\(/g, "asin(")
        .replace(/\bacos\(/g, "acos(")
        .replace(/\batan\(/g, "atan(")
        .replace(/\bsin\(/g, `Math.sin((${factor})*`)
        .replace(/\bcos\(/g, `Math.cos((${factor})*`)
        .replace(/\btan\(/g, `Math.tan((${factor})*`)
        .replace(/\basin\(/g, "asin(")
        .replace(/\bacos\(/g, "acos(")
        .replace(/\batan\(/g, "atan(")
        .replace(/\bsqrt\(/g, "Math.sqrt(")
        .replace(/\blog\(/g, "Math.log10(")
        .replace(/\bln\(/g, "Math.log(");

    const allowed =
        /^(?:(?:Math\.(?:PI|E|sin|cos|tan|sqrt|log10|log))|(?:asin|acos|atan)|[0-9+\-*/().,\s])*$/;

    if (!allowed.test(code)) {
        throw new Error("Invalid expression");
    }

    const answer = Function(
        "asin", "acos", "atan",
        '"use strict"; return (' + code + ')'
    )(
        x => isDegree ? Math.asin(x) * 180 / Math.PI : Math.asin(x),
        x => isDegree ? Math.acos(x) * 180 / Math.PI : Math.acos(x),
        x => isDegree ? Math.atan(x) * 180 / Math.PI : Math.atan(x)
    );

    return formatNumber(answer);
}

function calculate() {
    if (!expression.trim()) return;

    try {
        const original = expression;
        const answer = calculateExpression(expression);

        resultDisplay.textContent = answer;
        addHistory(original, answer);

        expression = answer;
        justCalculated = true;
        updateDisplay();
    } catch (error) {
        resultDisplay.textContent = "Error";
        justCalculated = true;
    }
}

// INPUT
function insertValue(value) {
    if (justCalculated) {
        if (/^[0-9.]$/.test(value)) {
            expression = "";
        }
        justCalculated = false;
    }

    expression += value;
    resultDisplay.textContent = "0";
    updateDisplay();
}

function clearAll() {
    expression = "";
    resultDisplay.textContent = "0";
    justCalculated = false;
    updateDisplay();
}

function deleteLast() {
    if (justCalculated) {
        clearAll();
        return;
    }

    expression = expression.slice(0, -1);
    updateDisplay();
}

function changeSign() {
    if (!expression) return;

    if (expression.startsWith("-(") && expression.endsWith(")")) {
        expression = expression.slice(2, -1);
    } else {
        expression = `-(${expression})`;
    }

    justCalculated = false;
    updateDisplay();
}

// HISTORY
function addHistory(original, answer) {
    history.unshift({ expression: original, answer: answer });
    history = history.slice(0, 30);

    try {
        localStorage.setItem(
            "calculatorHistory",
            JSON.stringify(history)
        );
    } catch {
        // The calculator remains usable when browser storage is unavailable.
    }

    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = "";

    if (history.length === 0) {
        historyList.innerHTML =
            '<p class="empty">No calculations yet</p>';
        return;
    }

    history.forEach(item => {
        const div = document.createElement("div");
        div.className = "history-item";

        const question = document.createElement("p");
        question.textContent = item.expression;

        const answer = document.createElement("strong");
        answer.textContent = "= " + item.answer;

        div.append(question, answer);

        div.addEventListener("click", () => {
            expression = item.answer;
            resultDisplay.textContent = item.answer;
            justCalculated = true;
            updateDisplay();
        });

        historyList.appendChild(div);
    });
}

// BUTTON ACTIONS
document.querySelectorAll("[data-insert]").forEach(button => {
    button.addEventListener("click", () => {
        insertValue(button.dataset.insert);
    });
});

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;

        switch (action) {
            case "calculate":
                calculate();
                break;
            case "clear":
                clearAll();
                break;
            case "delete":
                deleteLast();
                break;
            case "sign":
                changeSign();
                break;
            case "angle":
                isDegree = !isDegree;
                updateDisplay();
                break;
            case "mc":
                memory = 0;
                updateDisplay();
                break;
            case "mr":
                insertValue(String(memory));
                break;
            case "mplus":
            case "mminus":
                try {
                    const current = Number(calculateExpression(expression));
                    memory += action === "mplus" ? current : -current;
                    updateDisplay();
                } catch {
                    resultDisplay.textContent = "Invalid memory operation";
                }
                break;
        }
    });
});

document.getElementById("clearHistory")
    .addEventListener("click", () => {
        history = [];
        try {
            localStorage.removeItem("calculatorHistory");
        } catch {
            // Clearing in-memory history is enough if storage is unavailable.
        }
        renderHistory();
    });

// KEYBOARD
document.addEventListener("keydown", event => {
    const key = event.key;

    if (/^[0-9.]$/.test(key)) {
        insertValue(key);
    } else if (["+", "-", "*", "/", "(", ")", "%", "^"].includes(key)) {
        insertValue(key);
    } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        calculate();
    } else if (key === "Backspace") {
        deleteLast();
    } else if (key === "Escape") {
        clearAll();
    }
});

// THEME
document.getElementById("themeBtn")
    .addEventListener("click", () => {
        document.body.classList.toggle("light");
        document.getElementById("themeBtn").textContent =
            document.body.classList.contains("light") ? "☾" : "☀";
    });

// VOICE CALCULATOR
const voiceBtn = document.getElementById("voiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

function voiceMessage(message) {
    if (voiceStatus) {
        voiceStatus.textContent = message;
    }
}

function convertSpokenNumbers(text) {
    const words = {
        zero: "0", one: "1", two: "2", three: "3",
        four: "4", five: "5", six: "6", seven: "7",
        eight: "8", nine: "9", ten: "10",
        eleven: "11", twelve: "12", thirteen: "13",
        fourteen: "14", fifteen: "15", sixteen: "16",
        seventeen: "17", eighteen: "18", nineteen: "19",
        twenty: "20", thirty: "30", forty: "40",
        fifty: "50", sixty: "60", seventy: "70",
        eighty: "80", ninety: "90"
    };

    text = text.replace(
        /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
        (_, a, b) => String(Number(words[a]) + Number(words[b]))
    );

    Object.keys(words).forEach(word => {
        text = text.replace(
            new RegExp("\\b" + word + "\\b", "g"),
            words[word]
        );
    });

    return text;
}

function processVoice(spoken) {
    spoken = spoken.toLowerCase()
        .replace(/[?!,]/g, "")
        .trim();

    // CLEAR AND DELETE
    if (/^(clear|clear calculator|reset calculator)$/.test(spoken)) {
        clearAll();
        voiceMessage("Calculator cleared");
        return;
    }

    if (/^(delete|backspace|delete last)$/.test(spoken)) {
        deleteLast();
        voiceMessage("Deleted");
        return;
    }

    // ANGLE MODE
    if (/^(degree|degrees|degree mode|switch to degrees)$/.test(spoken)) {
        isDegree = true;
        updateDisplay();
        voiceMessage("Degree mode enabled");
        return;
    }

    if (/^(radian|radians|radian mode|switch to radians)$/.test(spoken)) {
        isDegree = false;
        updateDisplay();
        voiceMessage("Radian mode enabled");
        return;
    }

    if (/^(change angle|toggle angle mode)$/.test(spoken)) {
        isDegree = !isDegree;
        updateDisplay();
        voiceMessage(isDegree ? "Degree mode" : "Radian mode");
        return;
    }

    // MEMORY
    if (/^(clear memory|memory clear)$/.test(spoken)) {
        memory = 0;
        updateDisplay();
        voiceMessage("Memory cleared");
        return;
    }

    if (/^(memory recall|recall memory|show memory)$/.test(spoken)) {
        insertValue(String(memory));
        voiceMessage("Memory recalled");
        return;
    }

    if (/^(memory plus|add to memory)$/.test(spoken)) {
        try {
            memory += Number(calculateExpression(expression));
            updateDisplay();
            voiceMessage("Added to memory");
        } catch {
            voiceMessage("Enter a calculation first");
        }
        return;
    }

    if (/^(memory minus|subtract from memory)$/.test(spoken)) {
        try {
            memory -= Number(calculateExpression(expression));
            updateDisplay();
            voiceMessage("Subtracted from memory");
        } catch {
            voiceMessage("Enter a calculation first");
        }
        return;
    }

    // HISTORY
    if (/^(clear history|delete history)$/.test(spoken)) {
        history = [];
        try {
            localStorage.removeItem("calculatorHistory");
        } catch {
            // Clearing in-memory history is enough if storage is unavailable.
        }
        renderHistory();
        voiceMessage("History cleared");
        return;
    }

    if (/^(read last answer|speak last answer)$/.test(spoken)) {
        if ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window) {
            const speech = new SpeechSynthesisUtterance(resultDisplay.textContent);
            speech.lang = "en-IN";
            window.speechSynthesis.speak(speech);
            voiceMessage("Reading answer");
        } else {
            voiceMessage("Answer speech is not supported in this browser.");
        }
        return;
    }

    // CALCULATE CURRENT EXPRESSION
    if (/^(calculate|equals|equal|show result)$/.test(spoken)) {
        calculate();
        voiceMessage("Calculation completed");
        return;
    }

    // MATHEMATICAL WORD CONVERSION
    spoken = spoken
        .replace(/what is|calculate|work out|evaluate/g, "")
        .replace(/square root of/g, "sqrt ")
        .replace(/square root/g, "sqrt ")
        .replace(/inverse sine of|sine inverse of|arcsine of/g, "asin ")
        .replace(/inverse cosine of|cosine inverse of|arccos of/g, "acos ")
        .replace(/inverse tangent of|tangent inverse of|arctan of/g, "atan ")
        .replace(/sine of|sine/g, "sin ")
        .replace(/cosine of|cosine/g, "cos ")
        .replace(/tangent of|tangent/g, "tan ")
        .replace(/natural logarithm of|natural log of/g, "ln ")
        .replace(/logarithm of|log of/g, "log ")
        .replace(/raised to the power of|raised to power|power of/g, "^")
        .replace(/multiplied by|multiply by|times|into/g, "*")
        .replace(/divided by|divide by/g, "/")
        .replace(/plus|add/g, "+")
        .replace(/minus|subtract/g, "-")
        .replace(/percent(?!age)/g, "%")
        .replace(/open bracket|open parenthesis/g, "(")
        .replace(/close bracket|close parenthesis/g, ")")
        .replace(/point/g, ".")
        .replace(/\bpi\b/g, "pi");

    spoken = convertSpokenNumbers(spoken);

    spoken = spoken.replace(
        /\b(sin|cos|tan|asin|acos|atan|sqrt|log|ln)\s+(-?\d+(?:\.\d+)?)/g,
        "$1($2)"
    );

    spoken = spoken.replace(/\s+/g, "");

    if (!spoken) {
        voiceMessage("No calculation recognized");
        return;
    }

    try {
        const answer = calculateExpression(spoken);

        expression = spoken;
        updateDisplay();
        calculate();

        voiceMessage("Answer is " + answer);
    } catch (error) {
        voiceMessage("Could not understand. Please try again.");
    }
}

if (voiceBtn && voiceStatus) {
    voiceBtn.type = "button";

    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        voiceMessage("Voice not supported. Use Chrome.");
        voiceBtn.disabled = true;
    } else {
        const recognition = new SpeechRecognition();

        recognition.lang = "en-US";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 5;

        let listening = false;
        let finalTranscript = "";
        let recognitionError = "";

        voiceBtn.addEventListener("click", () => {
            if (listening) {
                recognition.stop();
                voiceMessage("Processing...");
                return;
            }

            finalTranscript = "";
            recognitionError = "";

            try {
                recognition.start();
            } catch (error) {
                listening = false;
                voiceMessage(error.name === "InvalidStateError"
                    ? "Voice recognition is already active"
                    : "Please try again");
            }
        });

        recognition.onstart = () => {
            listening = true;
            voiceMessage("Listening... Speak clearly");
        };

        recognition.onresult = event => {
            let interimTranscript = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript.trim();
                if (event.results[i].isFinal) {
                    finalTranscript = finalTranscript
                        ? finalTranscript + " " + transcript
                        : transcript;
                } else {
                    interimTranscript += transcript + " ";
                }
            }

            if (interimTranscript) {
                voiceMessage("Listening: " + interimTranscript.trim());
            }

        };

        recognition.onerror = event => {
            recognitionError = event.error;

            const messages = {
                "no-speech": "No speech detected. Try again.",
                "audio-capture": "Microphone not found or unavailable.",
                "not-allowed": "Microphone permission denied. Allow microphone access.",
                "service-not-allowed": "Speech recognition is blocked in this browser.",
                "network": "Speech service is unavailable. Check internet/VPN/proxy, or try Chrome.",
                "aborted": "Voice recognition stopped."
            };

            voiceMessage(messages[event.error] || "Voice error: " + event.error);
        };

        recognition.onnomatch = () => {
            recognitionError = "nomatch";
            voiceMessage("Could not recognize speech. Please try again.");
        };

        recognition.onend = () => {
            listening = false;

            if (!recognitionError && finalTranscript) {
                processVoice(finalTranscript);
            } else if (!recognitionError) {
                voiceMessage("No speech detected. Try again.");
            }
        };
    }
}
