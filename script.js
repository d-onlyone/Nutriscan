/**
 * NUTRISCAN - INTERACTIVE SCRIPT (MAKANAN & MINUMAN)
 * Handles real-time search chips, type filtering (makanan vs minuman),
 * dynamic unit switching (gram vs ml), instant portion recalculations,
 * BMI & TDEE calculation, and mobile navigation.
 */

// 1. Mobile Menu Drawer Toggle & Initial Setup
document.addEventListener("DOMContentLoaded", function () {
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");

    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", function () {
            navLinks.classList.toggle("active");
            const icon = menuToggle.querySelector("i");
            if (navLinks.classList.contains("active")) {
                icon.classList.remove("fa-bars");
                icon.classList.add("fa-xmark");
            } else {
                icon.classList.remove("fa-xmark");
                icon.classList.add("fa-bars");
            }
        });

        // Close mobile menu when clicking a link
        navLinks.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("active");
                const icon = menuToggle.querySelector("i");
                if (icon) {
                    icon.classList.remove("fa-xmark");
                    icon.classList.add("fa-bars");
                }
            });
        });
    }

    // Clear search input button
    const clearBtn = document.getElementById("clearSearchInput");
    const searchInput = document.getElementById("foodSearchInput");
    if (clearBtn && searchInput) {
        clearBtn.addEventListener("click", function () {
            searchInput.value = "";
            searchInput.focus();
        });
    }

    // Auto-scroll to result if an active result container is present
    const urlHash = window.location.hash;
    if (urlHash) {
        const targetElement = document.querySelector(urlHash);
        if (targetElement) {
            setTimeout(() => {
                targetElement.scrollIntoView({ behavior: "smooth" });
            }, 100);
        }
    } else {
        const resultSection = document.getElementById("nutritionResult");
        if (resultSection) {
            setTimeout(() => {
                resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 150);
        }
    }

    // Run initial BMI calculation
    calculateBMI();

    // Trigger initial unit sync for portion calculator if pre-selected
    const portionSelect = document.getElementById("portionFoodSelect");
    if (portionSelect && portionSelect.value) {
        onLivePortionChange();
    }

    // Initialize Theme (Dark / Light Mode)
    initTheme();

    // Initialize Animated Charts
    renderMacroDonutChart();
    renderComparisonRadarChart();
    renderDiaryMacroChart();

    // Initialize Meal Planner (default to deficit)
    loadMealPlan("deficit");

    // Initialize Food Explorer & Racik Menu Builder
    initExplorer();
    loadBuilderPreset("warteg");
});

// 2. Filter Search by Type (Semua / Makanan / Minuman)
function filterTypeSearch(type, btn) {
    // Update active tab button
    document.querySelectorAll(".type-tab-btn").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    const searchInput = document.getElementById("foodSearchInput");
    const chipsFood = document.querySelectorAll(".chip-food");
    const chipsDrink = document.querySelectorAll(".chip-drink");
    const datalist = document.getElementById("food-list");

    if (type === "food") {
        chipsFood.forEach(c => c.style.display = "inline-flex");
        chipsDrink.forEach(c => c.style.display = "none");
        if (searchInput) searchInput.placeholder = "Cari makanan, cth: Cromboloni, Seblak Rafael, Mie Gacoan, Sate Taichan...";
    } else if (type === "drink") {
        chipsFood.forEach(c => c.style.display = "none");
        chipsDrink.forEach(c => c.style.display = "inline-flex");
        if (searchInput) searchInput.placeholder = "Cari minuman, cth: Butterscotch Latte, Es Teh Solo, Bir Pletok, Kopi Joss...";
    } else {
        chipsFood.forEach(c => c.style.display = "inline-flex");
        chipsDrink.forEach(c => c.style.display = "inline-flex");
        if (searchInput) searchInput.placeholder = "Cari makanan atau minuman, cth: Cromboloni, Seblak Rafael, Butterscotch Latte, Es Teh Solo...";
    }

    // Filter Datalist Options
    if (datalist && window.ALL_FOODS_DATA) {
        datalist.innerHTML = "";
        window.ALL_FOODS_DATA.forEach(item => {
            const isMatch = (type === "all") || (item.item_type === type);
            if (isMatch) {
                const opt = document.createElement("option");
                opt.value = item.name;
                opt.textContent = `${item.name} (${item.calories} kcal / ${item.serving})`;
                datalist.appendChild(opt);
            }
        });
    }
}

// 3. Quick Search Handler
function quickSearch(foodName) {
    const input = document.getElementById("foodSearchInput");
    const form = document.getElementById("searchForm");
    if (input && form) {
        input.value = foodName;
        form.submit();
    }
}

// 4. Quick Compare Handlers
function setCompare(f1, f2) {
    const input1 = document.getElementById("food1Input");
    const input2 = document.getElementById("food2Input");
    if (input1 && input2) {
        input1.value = f1;
        input2.value = f2;
        const compSection = document.getElementById("comparison");
        if (compSection) {
            compSection.scrollIntoView({ behavior: "smooth" });
        }
    }
}

function prefillCompare(foodName) {
    const input1 = document.getElementById("food1Input");
    const input2 = document.getElementById("food2Input");
    if (input1) {
        input1.value = foodName;
    }
    if (input2) {
        input2.focus();
    }
}

function prefillPortion(foodName) {
    const select = document.getElementById("portionFoodSelect");
    if (select) {
        select.value = foodName;
        onLivePortionChange();
    }
}

// 5. Dynamic Unit Switching for Portion & Diary
function getCurrentSelectedUnit() {
    const select = document.getElementById("portionFoodSelect");
    if (!select || !select.value || !window.ALL_FOODS_DATA) return "g/ml";
    const foodData = window.ALL_FOODS_DATA.find(f => f.name.toLowerCase() === select.value.toLowerCase());
    if (foodData && foodData.item_type === "drink") return "ml";
    return "g";
}

function syncPortionSlider(val) {
    const slider = document.getElementById("portionRangeSlider");
    const badge = document.getElementById("portionBadgeVal");
    const unit = getCurrentSelectedUnit();
    if (slider) slider.value = val;
    if (badge) badge.textContent = val + " " + unit;
    updateQuickButtonsState(val);
    onLivePortionChange();
}

function syncPortionInput(val) {
    const input = document.getElementById("portionSizeInput");
    const badge = document.getElementById("portionBadgeVal");
    const unit = getCurrentSelectedUnit();
    if (input) input.value = val;
    if (badge) badge.textContent = val + " " + unit;
    updateQuickButtonsState(val);
    onLivePortionChange();
}

function setPortionVal(val) {
    const input = document.getElementById("portionSizeInput");
    const slider = document.getElementById("portionRangeSlider");
    const badge = document.getElementById("portionBadgeVal");
    const unit = getCurrentSelectedUnit();
    if (input) input.value = val;
    if (slider) slider.value = val;
    if (badge) badge.textContent = val + " " + unit;
    updateQuickButtonsState(val);
    onLivePortionChange();
}

function updateQuickButtonsState(val) {
    document.querySelectorAll(".btn-quick-portion").forEach(btn => {
        const text = btn.textContent;
        const match = text.match(/\d+/);
        if (match && match[0] === String(val)) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });
}

function updateQuickButtonsLabels(isDrink) {
    const container = document.getElementById("quickPortionButtonsContainer");
    if (!container) return;

    if (isDrink) {
        container.innerHTML = `
            <span class="quick-label">Volume Cepat:</span>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(100)">100 ml</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(150)">150 ml (Cangkir)</button>
            <button type="button" class="btn-quick-portion active" onclick="setPortionVal(250)">250 ml (1 Gelas)</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(350)">350 ml (Gelas Besar)</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(500)">500 ml (1 Botol)</button>
        `;
    } else {
        container.innerHTML = `
            <span class="quick-label">Porsi Cepat:</span>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(50)">50 g</button>
            <button type="button" class="btn-quick-portion active" onclick="setPortionVal(100)">100 g</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(150)">150 g</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(200)">200 g</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(250)">250 g</button>
            <button type="button" class="btn-quick-portion" onclick="setPortionVal(500)">500 g</button>
        `;
    }
}

// 6. Client-Side Instant Portion Calculator
function onLivePortionChange() {
    const foodSelect = document.getElementById("portionFoodSelect");
    const portionInput = document.getElementById("portionSizeInput");
    const resultBox = document.getElementById("livePortionResultContainer");
    const inputLabel = document.getElementById("portionInputLabel");
    const badgeVal = document.getElementById("portionBadgeVal");

    if (!foodSelect || !portionInput || !resultBox) return;

    const selectedFoodName = foodSelect.value;
    const portionVal = parseFloat(portionInput.value) || 100;

    if (!selectedFoodName || !window.ALL_FOODS_DATA) {
        return;
    }

    const foodData = window.ALL_FOODS_DATA.find(f => f.name.toLowerCase() === selectedFoodName.toLowerCase());
    if (!foodData) return;

    const isDrink = foodData.item_type === "drink" || (foodData.unit && foodData.unit === "ml");
    const unitStr = isDrink ? "ml" : "gram";

    // Update Label and badge units
    if (inputLabel) {
        inputLabel.innerHTML = isDrink
            ? `<i class="fa-solid fa-mug-hot"></i> Volume Minuman (ml)`
            : `<i class="fa-solid fa-weight-scale"></i> Berat Porsi (gram)`;
    }
    if (badgeVal) {
        badgeVal.textContent = portionVal + " " + (isDrink ? "ml" : "g");
    }

    // Update Quick Buttons labels if type changed
    if (foodSelect.dataset.lastType !== (isDrink ? "drink" : "food")) {
        updateQuickButtonsLabels(isDrink);
        foodSelect.dataset.lastType = isDrink ? "drink" : "food";
    }

    const mult = portionVal / 100.0;
    const cals = (foodData.calories * mult).toFixed(1);
    const protein = (foodData.protein * mult).toFixed(1);
    const carbs = (foodData.carbs * mult).toFixed(1);
    const fat = (foodData.fat * mult).toFixed(1);
    const fiber = (foodData.fiber * mult).toFixed(1);
    const sugar = (foodData.sugar * mult).toFixed(1);
    const sodium = (foodData.sodium * mult).toFixed(1);

    // Update display DOM
    document.getElementById("portionFoodNameDisplay").textContent = foodData.name;
    document.getElementById("portionWeightDisplay").textContent = portionVal;
    const unitDisplay = document.getElementById("portionUnitDisplay");
    if (unitDisplay) unitDisplay.textContent = unitStr;

    document.getElementById("portionCaloriesDisplay").textContent = cals;
    document.getElementById("portionProtDisplay").textContent = protein;
    document.getElementById("portionCarbDisplay").textContent = carbs;
    document.getElementById("portionFatDisplay").textContent = fat;
    document.getElementById("portionFibDisplay").textContent = fiber;
    document.getElementById("portionSugDisplay").textContent = sugar;
    document.getElementById("portionSodDisplay").textContent = sodium;

    // Update 1-Click Save Form hidden fields
    const saveFoodInput = document.getElementById("portionSaveFoodInput");
    const savePortionInput = document.getElementById("portionSavePortionInput");
    if (saveFoodInput) saveFoodInput.value = foodData.name;
    if (savePortionInput) savePortionInput.value = portionVal;

    resultBox.style.display = "block";
}

// 7. Dynamic Unit on Diary Form
function updateDiaryInputUnit(selectEl) {
    const selectedOption = selectEl.options[selectEl.selectedIndex];
    const unit = selectedOption ? selectedOption.getAttribute("data-unit") : "gram";
    const label = document.getElementById("diaryPortionLabel");
    const input = document.getElementById("diaryPortionInput");

    if (unit === "ml") {
        if (label) label.innerHTML = `<i class="fa-solid fa-mug-hot"></i> Volume Minuman (ml)`;
        if (input) input.placeholder = "Contoh: 250 (ml)";
    } else {
        if (label) label.innerHTML = `<i class="fa-solid fa-weight-scale"></i> Berat Porsi (gram)`;
        if (input) input.placeholder = "Contoh: 150 (gram)";
    }
}

// 8. Interactive BMI & Calorie Needs (TDEE) Calculator
function calculateBMI() {
    const ageEl = document.getElementById("bmiAge");
    const heightEl = document.getElementById("bmiHeight");
    const weightEl = document.getElementById("bmiWeight");
    const activityEl = document.getElementById("bmiActivity");
    const isMale = document.getElementById("genderMale") ? document.getElementById("genderMale").checked : true;

    if (!heightEl || !weightEl) return;

    const age = parseFloat(ageEl ? ageEl.value : 25) || 25;
    const heightCm = parseFloat(heightEl.value) || 170;
    const weightKg = parseFloat(weightEl.value) || 65;
    const activityFactor = parseFloat(activityEl ? activityEl.value : 1.375) || 1.375;

    // BMI Formula = weight (kg) / (height (m))^2
    const heightM = heightCm / 100.0;
    const bmi = weightKg / (heightM * heightM);
    const roundedBMI = bmi.toFixed(1);

    // BMI Status Category
    let statusText = "Berat Badan Normal / Ideal";
    let statusClass = "status-normal";
    let adviceText = "Bagus sekali! Pola makan seimbang dan hidrasi cukup menjaga metabolisme optimal.";

    if (bmi < 18.5) {
        statusText = "Berat Badan Kurang (Underweight)";
        statusClass = "status-under";
        adviceText = "Tingkatkan asupan makanan bernutrisi tinggi protein dan kalori sehat untuk mencapai berat badan ideal.";
    } else if (bmi >= 18.5 && bmi < 25.0) {
        statusText = "Berat Badan Ideal / Normal";
        statusClass = "status-normal";
        adviceText = "Pertahankan pola makan seimbang dan asupan cairan 2.000 ml per hari untuk kebugaran maksimal.";
    } else if (bmi >= 25.0 && bmi < 30.0) {
        statusText = "Kelebihan Berat Badan (Overweight)";
        statusClass = "status-over";
        adviceText = "Kurangi konsumsi minuman manis dan makanan berlemak tinggi, serta tingkatkan aktivitas fisik harian.";
    } else {
        statusText = "Obesitas";
        statusClass = "status-obese";
        adviceText = "Sangat dianjurkan untuk membatasi minuman bergula tinggi dan berkonsultasi dengan dokter atau ahli gizi.";
    }

    // Mifflin-St Jeor Equation for BMR
    let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
    if (isMale) {
        bmr += 5;
    } else {
        bmr -= 161;
    }

    const tdee = Math.round(bmr * activityFactor);

    // Update DOM
    const bmiValueEl = document.getElementById("bmiValue");
    const bmiStatusEl = document.getElementById("bmiStatus");
    const tdeeValueEl = document.getElementById("tdeeValue");
    const tdeeAdviceEl = document.getElementById("tdeeAdvice");

    if (bmiValueEl) bmiValueEl.textContent = roundedBMI;
    if (bmiStatusEl) {
        bmiStatusEl.textContent = statusText;
        bmiStatusEl.className = "bmi-status-pill " + statusClass;
    }
    if (tdeeValueEl) tdeeValueEl.textContent = tdee.toLocaleString("id-ID");
    if (tdeeAdviceEl) tdeeAdviceEl.textContent = adviceText;
}


// 9. Interactive Education & Facts Filters
function filterEducationCategory(cat, btn) {
    document.querySelectorAll(".edu-tab-btn").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    document.querySelectorAll(".edu-card").forEach(card => {
        const cardType = card.getAttribute("data-edu-type");
        if (cat === "all" || cardType === cat) {
            card.style.display = "flex";
        } else {
            card.style.display = "none";
        }
    });
}

function filterFactsCategory(cat, btn) {
    document.querySelectorAll(".fact-filter-btn").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    document.querySelectorAll(".fact-card").forEach(card => {
        const cardType = card.getAttribute("data-fact-type");
        if (cat === "all" || cardType === cat) {
            card.style.display = "block";
        } else {
            card.style.display = "none";
        }
    });
}

// ==========================================================================
// 10. ADVANCED UPGRADES: THEME, CHARTS, SCANNER, PLANNER, EXPLORER, QUIZ
// ==========================================================================

// Theme Switcher (Dark / Light Mode)
function initTheme() {
    const savedTheme = localStorage.getItem("nutriscan_theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
    updateThemeIcon(savedTheme);

    const toggleBtn = document.getElementById("themeToggleBtn");
    if (toggleBtn) {
        toggleBtn.addEventListener("click", function () {
            const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
            const newTheme = currentTheme === "dark" ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", newTheme);
            localStorage.setItem("nutriscan_theme", newTheme);
            updateThemeIcon(newTheme);
            renderMacroDonutChart();
            renderComparisonRadarChart();
            renderDiaryMacroChart();
        });
    }
}

function updateThemeIcon(theme) {
    const toggleBtn = document.getElementById("themeToggleBtn");
    if (!toggleBtn) return;
    const icon = toggleBtn.querySelector("i");
    if (!icon) return;
    if (theme === "dark") {
        icon.className = "fa-solid fa-sun";
        toggleBtn.title = "Ganti ke Mode Terang";
    } else {
        icon.className = "fa-solid fa-moon";
        toggleBtn.title = "Ganti ke Mode Gelap";
    }
}

// Chart.js: Macro Doughnut Chart
let macroDonutChartInstance = null;

function renderMacroDonutChart() {
    const canvas = document.getElementById("macroDonutChart");
    if (!canvas || typeof Chart === "undefined") return;

    const carbs = parseFloat(canvas.getAttribute("data-carbs")) || 0;
    const protein = parseFloat(canvas.getAttribute("data-protein")) || 0;
    const fat = parseFloat(canvas.getAttribute("data-fat")) || 0;

    if (macroDonutChartInstance) {
        macroDonutChartInstance.destroy();
    }

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";

    macroDonutChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: ["Karbohidrat", "Protein", "Lemak Total"],
            datasets: [{
                data: [carbs, protein, fat],
                backgroundColor: ["#0ea5e9", "#8b5cf6", "#eab308"],
                borderWidth: 2,
                borderColor: isDark ? "#131c31" : "#ffffff",
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "70%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (ctx) {
                            return ` ${ctx.label}: ${ctx.raw}% kalori`;
                        }
                    }
                }
            },
            animation: {
                animateScale: true,
                animateRotate: true
            }
        }
    });
}

// Chart.js: Comparison Radar Chart
let comparisonRadarChartInstance = null;

function renderComparisonRadarChart() {
    const canvas = document.getElementById("comparisonRadarChart");
    if (!canvas || typeof Chart === "undefined") return;

    const name1 = canvas.getAttribute("data-name1") || "Menu 1";
    const name2 = canvas.getAttribute("data-name2") || "Menu 2";

    const f1_cals = parseFloat(canvas.getAttribute("data-f1-cals")) || 0;
    const f1_prot = parseFloat(canvas.getAttribute("data-f1-prot")) || 0;
    const f1_fiber = parseFloat(canvas.getAttribute("data-f1-fiber")) || 0;
    const f1_sugar = parseFloat(canvas.getAttribute("data-f1-sugar")) || 0;
    const f1_fat = parseFloat(canvas.getAttribute("data-f1-fat")) || 0;

    const f2_cals = parseFloat(canvas.getAttribute("data-f2-cals")) || 0;
    const f2_prot = parseFloat(canvas.getAttribute("data-f2-prot")) || 0;
    const f2_fiber = parseFloat(canvas.getAttribute("data-f2-fiber")) || 0;
    const f2_sugar = parseFloat(canvas.getAttribute("data-f2-sugar")) || 0;
    const f2_fat = parseFloat(canvas.getAttribute("data-f2-fat")) || 0;

    const f1_score_prot = Math.min(100, (f1_prot / 30) * 100);
    const f1_score_fiber = Math.min(100, (f1_fiber / 10) * 100);
    const f1_score_lowsug = Math.max(0, 100 - (f1_sugar / 30) * 100);
    const f1_score_lowfat = Math.max(0, 100 - (f1_fat / 25) * 100);
    const f1_score_caleff = Math.max(10, 100 - (f1_cals / 500) * 80);

    const f2_score_prot = Math.min(100, (f2_prot / 30) * 100);
    const f2_score_fiber = Math.min(100, (f2_fiber / 10) * 100);
    const f2_score_lowsug = Math.max(0, 100 - (f2_sugar / 30) * 100);
    const f2_score_lowfat = Math.max(0, 100 - (f2_fat / 25) * 100);
    const f2_score_caleff = Math.max(10, 100 - (f2_cals / 500) * 80);

    if (comparisonRadarChartInstance) {
        comparisonRadarChartInstance.destroy();
    }

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";

    comparisonRadarChartInstance = new Chart(canvas, {
        type: "radar",
        data: {
            labels: ["Kekayaan Protein", "Kandungan Serat", "Ramah Gula (Rendah)", "Ramah Lemak (Rendah)", "Efisiensi Kalori"],
            datasets: [
                {
                    label: name1,
                    data: [f1_score_prot, f1_score_fiber, f1_score_lowsug, f1_score_lowfat, f1_score_caleff],
                    backgroundColor: "rgba(16, 185, 129, 0.25)",
                    borderColor: "#10b981",
                    pointBackgroundColor: "#10b981",
                    borderWidth: 2
                },
                {
                    label: name2,
                    data: [f2_score_prot, f2_score_fiber, f2_score_lowsug, f2_score_lowfat, f2_score_caleff],
                    backgroundColor: "rgba(14, 165, 233, 0.25)",
                    borderColor: "#0ea5e9",
                    pointBackgroundColor: "#0ea5e9",
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    angleLines: { color: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" },
                    grid: { color: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" },
                    pointLabels: {
                        color: isDark ? "#cbd5e1" : "#475569",
                        font: { size: 11, weight: "bold" }
                    },
                    ticks: { display: false, max: 100, min: 0 }
                }
            },
            plugins: {
                legend: {
                    position: "top",
                    labels: { color: isDark ? "#f8fafc" : "#0f172a", font: { weight: "bold" } }
                }
            }
        }
    });
}

// 11. Racik Menu / Mix & Match Meal Builder Logic
const builderPresets = {
    warteg: [
        { food: "Nasi Putih", portion: 150 },
        { food: "Ayam Bakar", portion: 120 },
        { food: "Tempe Orek", portion: 60 },
        { food: "Sayur Asem", portion: 150 },
        { food: "Teh Tawar", portion: 250 }
    ],
    gym: [
        { food: "Nasi Merah", portion: 150 },
        { food: "Dada Ayam Panggang", portion: 180 },
        { food: "Telur Rebus", portion: 100 },
        { food: "Brokoli rebus", portion: 100 },
        { food: "Whey Protein Shake", portion: 300 }
    ],
    nongkrong: [
        { food: "Cromboloni Cokelat", portion: 120 },
        { food: "Butterscotch Sea Salt Latte", portion: 300 }
    ],
    sarapan: [
        { food: "Bubur Ayam", portion: 250 },
        { food: "Telur Rebus", portion: 60 },
        { food: "Pisang", portion: 100 },
        { food: "Teh Tawar", portion: 250 }
    ]
};

let builderCart = [];
let builderLatestComboData = null;

function loadBuilderPreset(key) {
    const preset = builderPresets[key];
    if (!preset) return;
    builderCart = preset.map(p => ({ ...p }));
    analyzeBuilderCombo();
}

function addBuilderItem() {
    const foodInput = document.getElementById("builderFoodInput");
    const portionInput = document.getElementById("builderPortionInput");
    if (!foodInput || !portionInput) return;

    const foodName = foodInput.value.trim();
    const portion = parseFloat(portionInput.value) || 100;
    if (!foodName) {
        alert("Silakan ketik atau pilih nama makanan/minuman terlebih dahulu.");
        return;
    }

    builderCart.push({ food: foodName, portion: portion });
    foodInput.value = "";
    analyzeBuilderCombo();
}

function updateBuilderItemPortion(idx, newPortion) {
    const val = parseFloat(newPortion);
    if (isNaN(val) || val <= 0) return;
    if (builderCart[idx]) {
        builderCart[idx].portion = val;
        analyzeBuilderCombo();
    }
}

function removeBuilderItem(idx) {
    builderCart.splice(idx, 1);
    analyzeBuilderCombo();
}

function clearBuilderItems() {
    builderCart = [];
    builderLatestComboData = null;
    renderBuilderCartList([]);
    resetBuilderSummaryUI();
}

function analyzeBuilderCombo() {
    if (builderCart.length === 0) {
        renderBuilderCartList([]);
        resetBuilderSummaryUI();
        return;
    }

    fetch("/api/combo-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: builderCart })
    })
        .then(res => res.json())
        .then(json => {
            if (!json.success) {
                if (builderCart.length > 0) {
                    alert("Menu terakhir tidak ditemukan di database NutriScan. Pastikan memilih dari daftar saran.");
                    builderCart.pop();
                }
                return;
            }
            const data = json.data;
            builderLatestComboData = data;
            // Sinkronkan nama canonical dari server
            builderCart = data.items.map(it => ({ food: it.name, portion: it.portion }));
            renderBuilderCartList(data.items);
            updateBuilderSummaryUI(data);
        })
        .catch(err => console.error("Error analyzing combo:", err));
}

function renderBuilderCartList(items) {
    const listEl = document.getElementById("builderItemsList");
    const countEl = document.getElementById("builderItemCount");
    if (countEl) countEl.textContent = items.length;
    if (!listEl) return;

    if (items.length === 0) {
        listEl.innerHTML = `<div class="builder-empty-msg">Belum ada menu dalam racikan. Pilih paket instan atau tambahkan menu di atas!</div>`;
        return;
    }

    listEl.innerHTML = "";
    items.forEach((it, idx) => {
        const row = document.createElement("div");
        row.className = "builder-item-row";
        row.innerHTML = `
            <div class="builder-item-info">
                <div class="builder-item-name">${it.item_type === "drink" ? "🥤" : "🍛"} ${it.name}</div>
                <div class="builder-item-meta">${it.calories} kcal &bull; P: ${it.protein}g &bull; Gula: ${it.sugar}g</div>
            </div>
            <div class="builder-item-controls">
                <input type="number" class="builder-qty-input" value="${it.portion}" min="1" max="3000" step="10" onchange="updateBuilderItemPortion(${idx}, this.value)">
                <span class="builder-unit-tag">${it.unit === "ml" ? "ml" : "g"}</span>
                <button type="button" class="btn-remove-builder-item" onclick="removeBuilderItem(${idx})" title="Hapus item">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `;
        listEl.appendChild(row);
    });
}

function updateBuilderSummaryUI(data) {
    const t = data.totals;
    const m = data.macro_pct;
    const ns = data.nutri_score;

    document.getElementById("builderTotalCals").textContent = t.calories;
    document.getElementById("builderMassInfo").textContent = `${t.food_gram}g makanan • ${t.drink_ml} ml minuman`;
    document.getElementById("builderTotalProt").textContent = t.protein + "g";
    document.getElementById("builderTotalCarbs").textContent = t.carbs + "g";
    document.getElementById("builderTotalFat").textContent = t.fat + "g";
    document.getElementById("builderTotalSugar").textContent = t.sugar + "g";
    document.getElementById("builderTotalFiber").textContent = t.fiber + "g";
    document.getElementById("builderTotalSodium").textContent = t.sodium + "mg";

    document.getElementById("builderBarCarbs").style.width = m.carbs + "%";
    document.getElementById("builderBarProtein").style.width = m.protein + "%";
    document.getElementById("builderBarFat").style.width = m.fat + "%";

    document.getElementById("builderPctCarbs").textContent = m.carbs + "%";
    document.getElementById("builderPctProt").textContent = m.protein + "%";
    document.getElementById("builderPctFat").textContent = m.fat + "%";

    const gradeEl = document.getElementById("builderGradeCircle");
    const noteEl = document.getElementById("builderGradeNote");
    if (gradeEl && ns) {
        gradeEl.textContent = ns.grade;
        gradeEl.style.backgroundColor = ns.color;
    }
    if (noteEl && ns) {
        noteEl.innerHTML = `<strong>${ns.title}:</strong> ${ns.desc}`;
    }
}

function resetBuilderSummaryUI() {
    document.getElementById("builderTotalCals").textContent = "0";
    document.getElementById("builderMassInfo").textContent = "0g makanan • 0 ml minuman";
    document.getElementById("builderTotalProt").textContent = "0g";
    document.getElementById("builderTotalCarbs").textContent = "0g";
    document.getElementById("builderTotalFat").textContent = "0g";
    document.getElementById("builderTotalSugar").textContent = "0g";
    document.getElementById("builderTotalFiber").textContent = "0g";
    document.getElementById("builderTotalSodium").textContent = "0mg";
    document.getElementById("builderPctCarbs").textContent = "0%";
    document.getElementById("builderPctProt").textContent = "0%";
    document.getElementById("builderPctFat").textContent = "0%";
    const gradeEl = document.getElementById("builderGradeCircle");
    if (gradeEl) {
        gradeEl.textContent = "-";
        gradeEl.style.backgroundColor = "#64748b";
    }
    document.getElementById("builderGradeNote").textContent = "Tambahkan makanan atau minuman di sebelah kiri untuk melihat analisis paket makan Anda.";
}

function saveBuilderToDiary() {
    if (!builderCart || builderCart.length === 0) {
        alert("Racikan masih kosong!");
        return;
    }
    fetch("/api/diary/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: builderCart })
    })
        .then(res => res.json())
        .then(json => {
            if (json.success) {
                window.location.hash = "#diary";
                window.location.reload();
            }
        });
}

function copyBuilderSummary() {
    if (!builderLatestComboData) return;
    const t = builderLatestComboData.totals;
    const ns = builderLatestComboData.nutri_score;
    const listText = builderLatestComboData.items.map(i => `• ${i.name} (${i.portion} ${i.unit}) = ${i.calories} kcal`).join("\n");
    const msg = `🍛 RACIKAN MENU NUTRISCAN\n${listText}\n\n🔥 Total Kalori: ${t.calories} kcal (Nutri-Score ${ns.grade})\n💪 Protein: ${t.protein}g | 🍚 Karbo: ${t.carbs}g | 🧈 Lemak: ${t.fat}g | 🍬 Gula: ${t.sugar}g`;
    navigator.clipboard.writeText(msg).then(() => {
        alert("Ringkasan racikan menu berhasil disalin ke clipboard!");
    });
}

// 12. Smart Meal Planner Logic (with Swap Slot & Bulk Save)
let currentMealPlanGoal = "deficit";
let currentPlanMealsData = [];

function loadMealPlan(goal, btn) {
    currentMealPlanGoal = goal;
    document.querySelectorAll(".goal-tab-btn").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    fetch(`/api/meal-plan?goal=${encodeURIComponent(goal)}`)
        .then(res => res.json())
        .then(json => {
            if (!json.success) return;
            const data = json.data;
            currentPlanMealsData = data.meals;

            const planTitle = document.getElementById("planTitle");
            const planDesc = document.getElementById("planDesc");
            if (planTitle) planTitle.textContent = data.title;
            if (planDesc) planDesc.textContent = data.desc;

            refreshPlanTotalsUI();
            renderMealPlanCards(currentPlanMealsData);
        })
        .catch(err => console.error("Error loading meal plan:", err));
}

function refreshPlanTotalsUI() {
    let cal = 0, prot = 0, carb = 0, fat = 0, sug = 0, liq = 0;
    currentPlanMealsData.forEach(m => {
        const it = m.item;
        cal += it.calories;
        prot += it.protein;
        carb += it.carbs;
        fat += it.fat;
        sug += it.sugar;
        if (it.item_type === "drink") liq += it.portion;
    });

    const totalPlanCal = document.getElementById("totalPlanCal");
    const totalPlanProt = document.getElementById("totalPlanProt");
    const totalPlanCarb = document.getElementById("totalPlanCarb");
    const totalPlanFat = document.getElementById("totalPlanFat");
    const totalPlanSugar = document.getElementById("totalPlanSugar");
    const totalPlanLiquid = document.getElementById("totalPlanLiquid");

    if (totalPlanCal) totalPlanCal.innerHTML = `${Math.round(cal * 10) / 10} <small>kcal</small>`;
    if (totalPlanProt) totalPlanProt.innerHTML = `${Math.round(prot * 10) / 10} <small>g</small>`;
    if (totalPlanCarb) totalPlanCarb.innerHTML = `${Math.round(carb * 10) / 10} <small>g</small>`;
    if (totalPlanFat) totalPlanFat.innerHTML = `${Math.round(fat * 10) / 10} <small>g</small>`;
    if (totalPlanSugar) totalPlanSugar.innerHTML = `${Math.round(sug * 10) / 10} <small>g</small>`;
    if (totalPlanLiquid) totalPlanLiquid.innerHTML = `${Math.round(liq)} <small>ml</small>`;
}

function regenerateMealPlan() {
    const activeBtn = document.querySelector(".goal-tab-btn.active");
    loadMealPlan(currentMealPlanGoal, activeBtn);
}

function swapMealSlot(idx) {
    const targetMeal = currentPlanMealsData[idx];
    if (!targetMeal) return;

    fetch(`/api/meal-plan/swap?goal=${encodeURIComponent(currentMealPlanGoal)}&slot=${encodeURIComponent(targetMeal.slot_key || "lunch")}&current=${encodeURIComponent(targetMeal.item.name)}`)
        .then(res => res.json())
        .then(json => {
            if (!json.success) return;
            currentPlanMealsData[idx] = {
                ...targetMeal,
                item: json.data.item
            };
            refreshPlanTotalsUI();
            renderMealPlanCards(currentPlanMealsData);
        })
        .catch(err => console.error("Error swapping meal slot:", err));
}

function renderMealPlanCards(meals) {
    const container = document.getElementById("planMealsList");
    if (!container) return;
    container.innerHTML = "";

    meals.forEach((m, idx) => {
        const item = m.item;
        const card = document.createElement("div");
        card.className = "meal-plan-card";
        card.innerHTML = `
            <div class="meal-card-top-row">
                <div class="meal-time-tag">
                    <i class="fa-solid ${m.icon}"></i> ${m.meal_time}
                </div>
                <button type="button" class="btn-swap-meal" onclick="swapMealSlot(${idx})" title="Tukar dengan menu lain">
                    <i class="fa-solid fa-shuffle"></i> Tukar
                </button>
            </div>
            <div class="meal-food-title">${item.name}</div>
            <div class="meal-serving-pill">Porsi: ${item.portion} ${item.unit} (${item.calories} kcal)</div>
            <div class="meal-macro-pills">
                <span title="Protein">P: ${item.protein}g</span>
                <span title="Karbo">K: ${item.carbs}g</span>
                <span title="Lemak">L: ${item.fat}g</span>
                <span title="Gula">G: ${item.sugar}g</span>
            </div>
        `;
        container.appendChild(card);
    });
}

function addAllPlanMealsToDiary() {
    if (!currentPlanMealsData || currentPlanMealsData.length === 0) return;
    if (!confirm(`Simpan seluruh ${currentPlanMealsData.length} menu rencana makan ini ke Jurnal Harian Anda?`)) return;

    const payload = currentPlanMealsData.map(m => ({
        food: m.item.name,
        portion: m.item.portion
    }));

    fetch("/api/diary/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload })
    })
        .then(res => res.json())
        .then(json => {
            if (json.success) {
                window.location.hash = "#diary";
                window.location.reload();
            }
        });
}

// 13. Food Explorer Catalog Logic
let explorerAllItems = [];
let explorerCurrentFilter = "all";
let explorerSearchQuery = "";
let explorerCurrentSort = "default";
let explorerVisibleCount = 12;

function initExplorer() {
    fetch("/api/foods")
        .then(res => res.json())
        .then(json => {
            if (!json.success) return;
            explorerAllItems = json.data;
            renderExplorerGrid();
        })
        .catch(err => console.error("Error loading explorer foods:", err));
}

function filterExplorer(type, btn) {
    explorerCurrentFilter = type;
    explorerVisibleCount = 12;
    document.querySelectorAll(".exp-pill").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    renderExplorerGrid();
}

function onExplorerSearchChange() {
    const input = document.getElementById("explorerSearchInput");
    if (!input) return;
    explorerSearchQuery = input.value.trim().toLowerCase();
    explorerVisibleCount = 12;
    renderExplorerGrid();
}

function onExplorerSortChange() {
    const select = document.getElementById("explorerSortSelect");
    if (!select) return;
    explorerCurrentSort = select.value;
    renderExplorerGrid();
}

function renderExplorerGrid() {
    const grid = document.getElementById("explorerGrid");
    const loadMoreBtn = document.getElementById("btnLoadMoreExplorer");
    if (!grid) return;

    let filtered = explorerAllItems.filter(item => {
        if (explorerSearchQuery) {
            const nameMatch = item.name.toLowerCase().includes(explorerSearchQuery);
            const aliasMatch = (item.aliases || []).some(a => a.toLowerCase().includes(explorerSearchQuery));
            if (!nameMatch && !aliasMatch) return false;
        }

        if (explorerCurrentFilter === "high_protein") return (item.protein || 0) >= 12;
        if (explorerCurrentFilter === "low_calorie") return (item.calories || 0) <= 80;
        if (explorerCurrentFilter === "low_sugar") return (item.sugar || 0) <= 2.0;
        if (explorerCurrentFilter === "drinks_only") return item.item_type === "drink";
        if (explorerCurrentFilter === "viral") {
            const vNames = ["cromboloni", "gacoan", "seblak", "milk bun", "croffle", "daifuku", "taichan", "butterscotch", "es teh solo", "es cokelat"];
            return vNames.some(v => item.name.toLowerCase().includes(v));
        }
        if (explorerCurrentFilter === "nusantara") {
            const nNames = ["nasi", "sate", "soto", "rawon", "rendang", "gudeg", "pempek", "ayam", "bebek", "ikan", "tempe", "tahu", "wedang", "bir pletok", "cendol", "teler"];
            return nNames.some(n => item.name.toLowerCase().includes(n));
        }
        return true;
    });

    if (explorerCurrentSort === "cal_asc") {
        filtered.sort((a, b) => a.calories - b.calories);
    } else if (explorerCurrentSort === "cal_desc") {
        filtered.sort((a, b) => b.calories - a.calories);
    } else if (explorerCurrentSort === "prot_desc") {
        filtered.sort((a, b) => b.protein - a.protein);
    } else if (explorerCurrentSort === "sugar_asc") {
        filtered.sort((a, b) => a.sugar - b.sugar);
    } else if (explorerCurrentSort === "name_asc") {
        filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    const visibleItems = filtered.slice(0, explorerVisibleCount);
    grid.innerHTML = "";

    if (visibleItems.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">Tidak ada menu yang sesuai dengan filter pencarian.</div>`;
        if (loadMoreBtn) loadMoreBtn.style.display = "none";
        return;
    }

    visibleItems.forEach(item => {
        let gradeColor = "#10b981";
        let gradeLetter = "A";
        if (item.calories > 300 || item.sugar > 15) { gradeLetter = "D"; gradeColor = "#ea580c"; }
        else if (item.calories > 180 || item.sugar > 8) { gradeLetter = "C"; gradeColor = "#ca8a04"; }
        else if (item.protein > 8 || item.calories <= 80) { gradeLetter = "A"; gradeColor = "#059669"; }
        else { gradeLetter = "B"; gradeColor = "#16a34a"; }

        const card = document.createElement("div");
        card.className = "explorer-item-card";
        card.onclick = () => quickSearch(item.name);
        card.innerHTML = `
            <div>
                <div class="exp-item-head">
                    <span class="exp-cat-badge">${item.category || (item.item_type === 'drink' ? 'Minuman' : 'Makanan')}</span>
                    <span class="exp-grade-pill" style="background-color: ${gradeColor};">${gradeLetter}</span>
                </div>
                <div class="exp-name">${item.name}</div>
                <div class="exp-serving"><i class="fa-solid fa-scale-balanced"></i> ${item.serving}</div>
            </div>
            <div class="exp-macros">
                <span><i class="fa-solid fa-fire text-amber"></i> <strong>${item.calories}</strong> kcal</span>
                <span>P: <strong>${item.protein}</strong>g</span>
                <span>Gula: <strong>${item.sugar}</strong>g</span>
            </div>
        `;
        grid.appendChild(card);
    });

    if (loadMoreBtn) {
        loadMoreBtn.style.display = filtered.length > explorerVisibleCount ? "inline-block" : "none";
    }
}

function loadMoreExplorerItems() {
    explorerVisibleCount += 12;
    renderExplorerGrid();
}

// 14. Nutrition Receipt Modal & Copy Logic
function openNutritionReceiptModal() {
    const modal = document.getElementById("receiptModal");
    if (modal) modal.style.display = "flex";
}

function closeNutritionReceiptModal() {
    const modal = document.getElementById("receiptModal");
    if (modal) modal.style.display = "none";
}

function printReceipt() {
    window.print();
}

function copyReceiptText() {
    const receiptPaper = document.getElementById("printableReceipt");
    if (!receiptPaper) return;
    const text = receiptPaper.innerText;
    navigator.clipboard.writeText(text).then(() => {
        alert("Teks Struk Nutrisi berhasil disalin ke clipboard!");
    });
}

function copyNutritionSummary(name, cals, prot, carbs, fat, sugar, grade) {
    const summary = `🥗 NUTRISCAN NUTRITION CARD\nMenu: ${name}\nNutri-Score: Grade ${grade}\n🔥 Kalori: ${cals} kcal\n💪 Protein: ${prot}g\n🍚 Karbohidrat: ${carbs}g\n🧈 Lemak: ${fat}g\n🍬 Gula: ${sugar}g\n\n👉 Cek nutrisi harian Anda di NutriScan!`;
    navigator.clipboard.writeText(summary).then(() => {
        alert(`Ringkasan nutrisi untuk ${name} berhasil disalin ke clipboard!`);
    });
}

// 15. Interactive Health Quiz Logic (8 Soal Nusantara & Tren)
const quizQuestions = [
    {
        title: "Apakah secangkir kopi susu gula aren memiliki kalori yang setara atau bahkan lebih banyak dari sepiring nasi putih?",
        is_fact: true,
        explanation: "FAKTA! Sepiring nasi putih (100g) mengandung ~130–180 kcal. Sementara segelas es kopi susu gula aren dengan krimer kental manis bisa mencapai 200–260 kcal!"
    },
    {
        title: "Benarkah air kelapa murni pernah digunakan sebagai pengganti cairan infus medis darurat?",
        is_fact: true,
        explanation: "FAKTA! Pada masa Perang Dunia II di Pasifik, air kelapa murni steril dipakai sebagai infus darurat karena osmolaritas dan keseimbangan elektrolitnya mirip plasma darah manusia."
    },
    {
        title: "Apakah produk makanan atau minuman berlabel '0% Fat' (Bebas Lemak) sudah pasti rendah kalori?",
        is_fact: false,
        explanation: "MITOS! Produk berlabel bebas lemak sering kali ditambahkan gula pasir dan sirup glukosa tinggi untuk menjaga rasa dan tekstur, sehingga total kalorinya tetap tinggi."
    },
    {
        title: "Apakah minuman bir pletok khas Betawi mengandung alkohol yang memabukkan?",
        is_fact: false,
        explanation: "MITOS! Bir Pletok 100% halal dan non-alkohol. Warna merahnya berasal dari kayu secang alami yang direbus bersama jahe, serai, dan kapulaga berkhasiat antioksidan."
    },
    {
        title: "Secara persentase berat per 100g, apakah buah stroberi mengandung lebih banyak gula daripada buah lemon?",
        is_fact: true,
        explanation: "FAKTA! 100g stroberi mengandung ~4.9g gula, sedangkan lemon hanya ~2.5g gula. Kandungan asam sitrat pekat pada lemon menutupi rasa aslinya."
    },
    {
        title: "Apakah makan buah sesudah makan berat langsung membusuk di lambung dan tidak boleh dilakukan?",
        is_fact: false,
        explanation: "MITOS! Asam lambung manusia (pH 1.5–2.0) membunuh bakteri dan mencerna buah dengan baik kapan pun dimakan, baik sebelum maupun sesudah makan."
    },
    {
        title: "Benarkah mencincang bawang putih lalu mendiamkannya 10 menit sebelum dimasak dapat menjaga khasiat allicin-nya?",
        is_fact: true,
        explanation: "FAKTA! Enzim allinase butuh waktu sekitar 10 menit untuk membentuk senyawa allicin setelah bawang digeprek sebelum terkena panas kompor."
    },
    {
        title: "Apakah minum air putih saat merasa lapar bisa membantu membedakan rasa lapar asli vs dehidrasi ringan?",
        is_fact: true,
        explanation: "FAKTA! Sinyal haus dan lapar berasal dari area hipotalamus otak yang berdekatan, sehingga dehidrasi ringan sering disalahartikan sebagai rasa lapar (hunger confusion)."
    }
];

let quizCurrentIndex = 0;
let quizScore = 0;

function submitQuizAnswer(userAnswer) {
    const q = quizQuestions[quizCurrentIndex];
    const isCorrect = userAnswer === q.is_fact;

    if (isCorrect) {
        quizScore++;
    }

    const optionsGrid = document.getElementById("quizOptionsGrid");
    const feedbackBox = document.getElementById("quizFeedbackBox");
    const feedbackStatus = document.getElementById("feedbackStatus");
    const feedbackExp = document.getElementById("feedbackExplanation");
    const scoreBadge = document.getElementById("quizScoreBadge");

    if (optionsGrid) optionsGrid.style.display = "none";
    if (feedbackBox) feedbackBox.style.display = "block";

    if (feedbackStatus) {
        feedbackStatus.textContent = isCorrect ? "🎉 Jawaban Anda Benar!" : "❌ Kurang Tepat!";
        feedbackStatus.className = "feedback-status " + (isCorrect ? "correct" : "wrong");
    }
    if (feedbackExp) {
        feedbackExp.textContent = q.explanation;
    }
    if (scoreBadge) {
        scoreBadge.innerHTML = `<i class="fa-solid fa-star"></i> Skor: ${quizScore}`;
    }
}

function nextQuizQuestion() {
    quizCurrentIndex++;
    if (quizCurrentIndex >= quizQuestions.length) {
        showQuizResults();
        return;
    }

    const q = quizQuestions[quizCurrentIndex];
    const questionText = document.getElementById("quizQuestionText");
    const stepBadge = document.getElementById("quizStepBadge");
    const progressFill = document.getElementById("quizProgressFill");
    const optionsGrid = document.getElementById("quizOptionsGrid");
    const feedbackBox = document.getElementById("quizFeedbackBox");

    if (questionText) questionText.textContent = q.title;
    if (stepBadge) stepBadge.textContent = `Pertanyaan ${quizCurrentIndex + 1} dari ${quizQuestions.length}`;
    if (progressFill) progressFill.style.width = `${((quizCurrentIndex + 1) / quizQuestions.length) * 100}%`;

    if (optionsGrid) optionsGrid.style.display = "grid";
    if (feedbackBox) feedbackBox.style.display = "none";
}

function showQuizResults() {
    const quizBody = document.getElementById("quizBody");
    const quizResultView = document.getElementById("quizResultView");
    const scoreNum = document.getElementById("quizFinalScoreNum");
    const finalTitle = document.getElementById("quizFinalTitle");
    const finalDesc = document.getElementById("quizFinalDesc");

    if (quizBody) quizBody.style.display = "none";
    if (quizResultView) quizResultView.style.display = "block";

    if (scoreNum) scoreNum.textContent = `${quizScore} / ${quizQuestions.length}`;

    if (quizScore >= 6) {
        if (finalTitle) finalTitle.textContent = "🌟 Luar Biasa! Anda Ahli Gizi Sejati!";
        if (finalDesc) finalDesc.textContent = "Pemahaman Anda seputar nutrisi makanan & minuman sangat tajam! Terus terapkan pola makan sehat dalam kehidupan sehari-hari.";
        if (typeof confetti === "function") {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 }
            });
        }
    } else {
        if (finalTitle) finalTitle.textContent = "👍 Usaha yang Bagus!";
        if (finalDesc) finalDesc.textContent = "Anda sudah memahami dasar-dasar nutrisi. Baca kumpulan edukasi dan fakta unik di bawah untuk memperdalam pengetahuan gizi Anda!";
    }
}

function restartQuiz() {
    quizCurrentIndex = 0;
    quizScore = 0;

    const quizBody = document.getElementById("quizBody");
    const quizResultView = document.getElementById("quizResultView");
    const scoreBadge = document.getElementById("quizScoreBadge");

    if (quizBody) quizBody.style.display = "block";
    if (quizResultView) quizResultView.style.display = "none";
    if (scoreBadge) scoreBadge.innerHTML = `<i class="fa-solid fa-star"></i> Skor: 0`;

    const q = quizQuestions[0];
    const questionText = document.getElementById("quizQuestionText");
    const stepBadge = document.getElementById("quizStepBadge");
    const progressFill = document.getElementById("quizProgressFill");
    const optionsGrid = document.getElementById("quizOptionsGrid");
    const feedbackBox = document.getElementById("quizFeedbackBox");

    if (questionText) questionText.textContent = q.title;
    if (stepBadge) stepBadge.textContent = `Pertanyaan 1 dari ${quizQuestions.length}`;
    if (progressFill) progressFill.style.width = `${(1 / quizQuestions.length) * 100}%`;
    if (optionsGrid) optionsGrid.style.display = "grid";
    if (feedbackBox) feedbackBox.style.display = "none";
}

function shareQuizScore() {
    const text = `🏆 Saya baru saja menyelesaikan Kuis Nutrisi di NutriScan dengan skor ${quizScore}/${quizQuestions.length}! Ayo uji wawasan nutrisi makanan & minumanmu di NutriScan!`;
    navigator.clipboard.writeText(text).then(() => {
        alert("Skor Kuis berhasil disalin untuk dibagikan ke teman/media sosial!");
    });
}

// 16. Quick Water Logging, Custom Diary Targets, TDEE Sync & Diary Macro Chart
let diaryMacroChartInstance = null;

function renderDiaryMacroChart() {
    const canvas = document.getElementById("diaryMacroChart");
    if (!canvas || typeof Chart === "undefined") return;

    const carbs = parseFloat(canvas.getAttribute("data-carbs")) || 0;
    const protein = parseFloat(canvas.getAttribute("data-protein")) || 0;
    const fat = parseFloat(canvas.getAttribute("data-fat")) || 0;

    if (diaryMacroChartInstance) {
        diaryMacroChartInstance.destroy();
    }

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";

    diaryMacroChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: ["Karbohidrat", "Protein", "Lemak"],
            datasets: [{
                data: [carbs, protein, fat],
                backgroundColor: ["#0ea5e9", "#8b5cf6", "#eab308"],
                borderWidth: 2,
                borderColor: isDark ? "#1e293b" : "#f8fafc"
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${ctx.raw}%`
                    }
                }
            }
        }
    });
}

function quickLogWater(ml) {
    fetch("/api/diary/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ food: "Air Putih / Mineral", portion: ml }] })
    })
        .then(res => res.json())
        .then(json => {
            if (json.success) {
                window.location.hash = "#diary";
                window.location.reload();
            }
        });
}

function toggleTargetEditor() {
    const panel = document.getElementById("targetEditorPanel");
    if (!panel) return;
    panel.style.display = panel.style.display === "none" ? "block" : "none";
}

function saveCustomTargets() {
    const calInput = document.getElementById("customTargetCal");
    const liqInput = document.getElementById("customTargetLiquid");
    if (!calInput || !liqInput) return;

    fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            target_calories: parseInt(calInput.value, 10) || 2000,
            target_liquid: parseInt(liqInput.value, 10) || 2000
        })
    })
        .then(res => res.json())
        .then(json => {
            if (json.success) {
                window.location.hash = "#diary";
                window.location.reload();
            }
        });
}

function applyTdeeToDiary(mode) {
    const tdeeEl = document.getElementById("tdeeValue");
    if (!tdeeEl) return;
    const rawTdee = parseInt(tdeeEl.textContent.replace(/[^0-9]/g, ""), 10) || 2000;
    const targetCal = mode === "deficit" ? Math.max(1200, rawTdee - 400) : rawTdee;

    fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_calories: targetCal })
    })
        .then(res => res.json())
        .then(json => {
            if (json.success) {
                alert(`Target kalori jurnal harian berhasil diatur ke ${targetCal.toLocaleString("id-ID")} kcal!`);
                window.location.hash = "#diary";
                window.location.reload();
            }
        });
}
