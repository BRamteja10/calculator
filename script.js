
const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const historyList = document.getElementById("historyList");
const angleMode = document.getElementById("angleMode");
const memoryStatus = document.getElementById("memoryStatus");

let expression = "";
let memory = 0;
let isDegree = true;
let justCalculated = false;

let history = JSON.parse(
    localStorage.getItem("calculatorHistory") || "[]"
);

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

// Calculate mathematical expressions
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

    const trigFactor = isDegree ? "Math.PI/180" : "1";

    code = code
        .replace(/\bsin\(/g, `Math.sin((${trigFactor})*`)
        .replace(/\bcos\(/g, `Math.cos((${trigFactor})*`)
        .replace(/\btan\(/g, `Math.tan((${trigFactor})*`)
        .replace(/\bsqrt\(/g, "Math.sqrt(")
        .replace(/\blog\(/g, "Math.log10(")
        .replace(/\bln\(/g, "Math.log(");

    if (!/^[0-9+\-*/().,\sA-Za-z]*$/.test(code)) {
        throw new Error("Invalid expression");
    }

    const allowed = /^(?:(?:Math\.(?:PI|E|sin|cos|tan|sqrt|log10|log))|[0-9+\-*/().,\s])*$/;

    if (!allowed.test(code)) {
        throw new Error("Invalid expression");
    }

    const answer = Function('"use strict"; return (' + code + ')')();

    return formatNumber(answer);
}

function calculate() {
    if (!expression.trim()) return;

    try {
        const answer = calculateExpression(expression);

        resultDisplay.textContent = answer;

        addHistory(expression, answer);

        expression = answer;
        justCalculated = true;

        updateDisplay();
    } catch (error) {
        resultDisplay.textContent = "Error";
        justCalculated = true;
    }
}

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

// Calculation history
function addHistory(original, answer) {
    history.unshift({
        expression: original,
        answer: answer
    });

    history = history.slice(0, 30);

    localStorage.setItem(
        "calculatorHistory",
        JSON.stringify(history)
    );

    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = "";

    if (history.length === 0) {
        historyList.innerHTML =
            '<p class="empty">No calculations yet</p>';
        return;
    }

    history.forEach((item) => {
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

// Calculator button actions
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
                    const current = Number(
                        calculateExpression(expression)
                    );

                    memory += action === "mplus"
                        ? current
                        : -current;

                    updateDisplay();
                } catch {
                    resultDisplay.textContent = "Invalid memory operation";
                }
                break;
        }
    });
});

// Clear calculation history
document.getElementById("clearHistory")
    .addEventListener("click", () => {
        history = [];
        localStorage.removeItem("calculatorHistory");
        renderHistory();
    });

// Keyboard support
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

// Light and dark theme
document.getElementById("themeBtn")
    .addEventListener("click", () => {
        document.body.classList.toggle("light");

        document.getElementById("themeBtn").textContent =
            document.body.classList.contains("light") ? "☾" : "☀";
    });

// Voice calculator
const voiceBtn = document.getElementById("voiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

if (voiceBtn && voiceStatus) {

    if (!SpeechRecognition) {
        voiceStatus.textContent = "Voice not supported. Try Chrome.";
        voiceBtn.disabled = true;

    } else {
        const recognition = new SpeechRecognition();

        recognition.lang = "en-IN";
        recognition.continuous = false;
        recognition.interimResults = false;

        voiceBtn.addEventListener("click", () => {
            voiceStatus.textContent = "Listening...";

            try {
                recognition.start();
            } catch (error) {
                voiceStatus.textContent =
                    "Could not start. Please try again.";
            }
        });

        recognition.onresult = (event) => {
            let spoken =
                event.results[0][0].transcript.toLowerCase().trim();

            // Check clear command first
            if (/^(clear calculator|clear)$/i.test(spoken)) {
                clearAll();
                voiceStatus.textContent = "Calculator cleared";
                return;
            }

            // Convert number words into digits
            const numbers = {
                zero: "0", one: "1", two: "2",
                three: "3", four: "4", five: "5",
                six: "6", seven: "7", eight: "8",
                nine: "9", ten: "10", eleven: "11",
                twelve: "12", thirteen: "13",
                fourteen: "14", fifteen: "15",
                sixteen: "16", seventeen: "17",
                eighteen: "18", nineteen: "19",
                twenty: "20"
            };

            Object.keys(numbers).forEach(word => {
                spoken = spoken.replace(
                    new RegExp("\\b" + word + "\\b", "g"),
                    numbers[word]
                );
            });

            // Convert spoken operators
            spoken = spoken
                .replace(/plus/g, "+")
                .replace(/add/g, "+")
                .replace(/minus/g, "-")
                .replace(/subtract/g, "-")
                .replace(/multiplied by|times|multiply by/g, "*")
                .replace(/divided by|divide by/g, "/")
                .replace(/[^0-9+\-*/. ]/g, "")
                .trim();

            if (!spoken || !/^[0-9+\-*/. ]+$/.test(spoken)) {
                voiceStatus.textContent = "Sorry, try again";
                return;
            }

            expression = spoken.replace(/\s+/g, "");
            justCalculated = false;

            updateDisplay();
            calculate();

            voiceStatus.textContent =
                resultDisplay.textContent === "Error"
                    ? "Invalid calculation"
                    : "Calculation completed!";
        };

        // Show exact voice error
        recognition.onerror = (event) => {
            voiceStatus.textContent =
                "Voice error: " + event.error;

            console.log("Speech error:", event.error);
        };

        recognition.onend = () => {
            if (voiceStatus.textContent === "Listening...") {
                voiceStatus.textContent = "Tap Speak to try again";
            }
        };
    }
}

// Load saved history
renderHistory();
updateDisplay();
