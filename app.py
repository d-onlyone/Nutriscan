import os
import json
import random
from datetime import date
from flask import Flask, render_template, request, redirect, url_for, jsonify

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data", "foods.json")
DIARY_FILE = os.path.join(BASE_DIR, "data", "diary.json")
SETTINGS_FILE = os.path.join(BASE_DIR, "data", "settings.json")

# Memuat data makanan dan minuman dari file JSON
def load_all_foods():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r", encoding="utf-8") as file:
        data = json.load(file)
        # Normalisasi struktur data
        for item in data:
            if "aliases" not in item:
                if "alias" in item:
                    alias_val = item.pop("alias")
                    item["aliases"] = alias_val if isinstance(alias_val, list) else [alias_val]
                else:
                    item["aliases"] = []

            # Tentukan tipe makanan vs minuman
            if "item_type" not in item:
                if "ml" in item.get("serving", "").lower():
                    item["item_type"] = "drink"
                    item["unit"] = "ml"
                else:
                    item["item_type"] = "food"
                    item["unit"] = "gram"
        return data

foods = load_all_foods()

# Mengirim data makanan & minuman ke seluruh template HTML
@app.context_processor
def inject_global_data():
    foods_only = [f for f in foods if f.get("item_type") == "food"]
    drinks_only = [f for f in foods if f.get("item_type") == "drink"]
    return {
        "available_foods": foods,
        "food_items": foods_only,
        "drink_items": drinks_only,
        "food_names": [f["name"] for f in foods],
        "total_items_count": len(foods),
        "total_foods_count": len(foods_only),
        "total_drinks_count": len(drinks_only)
    }

# Pencarian makanan atau minuman (persis, alias, atau kemiripan kata)
def find_food(query_name):
    if not query_name:
        return None
    query = query_name.strip().lower()

    # 1. Kecocokan persis nama
    for item in foods:
        if item["name"].lower() == query:
            return item

    # 2. Kecocokan persis pada alias
    for item in foods:
        aliases = [a.lower() for a in item.get("aliases", [])]
        if query in aliases:
            return item

    # 3. Kecocokan sebagian nama
    for item in foods:
        if query in item["name"].lower():
            return item

    # 4. Kecocokan sebagian pada alias
    for item in foods:
        aliases = [a.lower() for a in item.get("aliases", [])]
        if any(query in a for a in aliases):
            return item

    return None

# Saran makanan / minuman jika pencarian tidak ditemukan persis
def get_food_suggestions(query, limit=5):
    if not query:
        return []
    q = query.strip().lower()
    matches = []
    for item in foods:
        name_lower = item["name"].lower()
        aliases = [a.lower() for a in item.get("aliases", [])]
        if q in name_lower or any(q in a for a in aliases):
            matches.append(item["name"])
        elif any(part in name_lower for part in q.split() if len(part) >= 3):
            matches.append(item["name"])
        if len(matches) >= limit:
            break
    return list(dict.fromkeys(matches))[:limit]

# Kalkulasi Nutri-Score Standar Internasional (Grade A, B, C, D, E)
def compute_nutri_score(item_type, calories, sugar, fat, sodium, protein, fiber):
    if item_type == "drink":
        n_energy = min(10, max(0, int(calories // 15)))
    else:
        n_energy = min(10, max(0, int(calories // 35)))

    n_sugar = min(10, max(0, int(sugar // 4.5)))
    n_fat = min(10, max(0, int(fat // 3.0)))
    n_sodium = min(10, max(0, int(sodium // 90)))
    total_negative = n_energy + n_sugar + n_fat + n_sodium

    p_fiber = min(5, max(0, int(fiber // 0.9)))
    p_protein = min(5, max(0, int(protein // 1.6)))
    total_positive = p_fiber + p_protein

    final_score = total_negative - total_positive

    if item_type == "drink":
        if calories <= 5 and sugar <= 0.5:
            grade = "A"
            title = "Kualitas Gizi Sempurna (Hidrasi Murni)"
            desc = "Minuman bebas kalori & gula tambahan, pilihan terbaik hidrasi harian."
            color = "#059669"
        elif final_score <= 1:
            grade = "B"
            title = "Kualitas Gizi Sangat Baik"
            desc = "Rendah kalori alami & elektrolit bermanfaat tanpa gula berlebih."
            color = "#10b981"
        elif final_score <= 5:
            grade = "C"
            title = "Kualitas Gizi Cukup / Standar"
            desc = "Kadar gula atau kalori wajar, konsumsi secara seimbang."
            color = "#eab308"
        elif final_score <= 9:
            grade = "D"
            title = "Perlu Dibatasi"
            desc = "Tinggi gula tambahan atau lemak jenuh, batasi frekuensi minum."
            color = "#f97316"
        else:
            grade = "E"
            title = "Padat Gula / Kalori Tinggi"
            desc = "Sangat tinggi kalori cair atau sirup. Nikmati hanya sesekali."
            color = "#ef4444"
    else:
        if final_score <= -1:
            grade = "A"
            title = "Kualitas Gizi Unggul (Sangat Baik)"
            desc = "Tinggi protein dan serat alami, sangat rendah gula dan lemak jenuh."
            color = "#059669"
        elif final_score <= 2:
            grade = "B"
            title = "Kualitas Gizi Baik"
            desc = "Pilihan makanan sehat, padat nutrisi esensial untuk menu harian."
            color = "#10b981"
        elif final_score <= 10:
            grade = "C"
            title = "Kualitas Gizi Seimbang"
            desc = "Nutrisi makro seimbang, nikmati dengan porsi normal."
            color = "#eab308"
        elif final_score <= 18:
            grade = "D"
            title = "Perhatikan Porsi"
            desc = "Relatif tinggi garam, minyak, atau kalori. Imbangi dengan sayur berserat."
            color = "#f97316"
        else:
            grade = "E"
            title = "Padat Kalori / Lemak / Garam"
            desc = "Kandungan minyak, santan, atau natrium tinggi. Batasi frekuensinya."
            color = "#ef4444"

    return {
        "grade": grade,
        "score": final_score,
        "title": title,
        "desc": desc,
        "color": color,
        "negative_pts": total_negative,
        "positive_pts": total_positive
    }

# Analisa Nutrisi Mendalam (Makanan & Minuman)
def analyze_nutrition(item, portion=100.0):
    if not item:
        return None

    item_type = item.get("item_type", "drink" if "ml" in item.get("serving", "").lower() else "food")
    unit = "ml" if item_type == "drink" else "gram"

    mult = float(portion) / 100.0
    cals = round(item.get("calories", 0) * mult, 1)
    protein = round(item.get("protein", 0) * mult, 1)
    carbs = round(item.get("carbs", 0) * mult, 1)
    fat = round(item.get("fat", 0) * mult, 1)
    sugar = round(item.get("sugar", 0) * mult, 1)
    fiber = round(item.get("fiber", 0) * mult, 1)
    sodium = round(item.get("sodium", 0) * mult, 1)

    # Kalori dari masing-masing makronutrisi (Protein: 4 kcal/g, Karbo: 4 kcal/g, Lemak: 9 kcal/g)
    prot_cal = protein * 4
    carb_cal = carbs * 4
    fat_cal = fat * 9
    total_macro_cal = prot_cal + carb_cal + fat_cal

    if total_macro_cal > 0:
        prot_pct = round((prot_cal / total_macro_cal) * 100)
        carb_pct = round((carb_cal / total_macro_cal) * 100)
        fat_pct = max(0, 100 - prot_pct - carb_pct)
    else:
        prot_pct, carb_pct, fat_pct = 0, 0, 0

    macro_pct = {
        "protein": prot_pct,
        "carbs": carb_pct,
        "fat": fat_pct
    }

    # Label Gizi Cerdas Spesifik untuk Makanan vs Minuman
    badges = []

    if item_type == "drink":
        # Badges khusus minuman
        if cals <= 5 and sugar <= 0.5:
            badges.append({"label": "Bebas Gula / 0 Kalori", "icon": "fa-droplet", "type": "badge-teal", "desc": "Sangat ideal untuk hidrasi harian tanpa asupan kalori"})
        elif sugar >= 12:
            badges.append({"label": "Tinggi Gula (Minuman Manis)", "icon": "fa-triangle-exclamation", "type": "badge-rose", "desc": "Kandungan gula cukup tinggi, batasi agar tidak berlebihan"})

        name_lower = item["name"].lower()
        if "air" in name_lower or "kelapa" in name_lower or "isotonik" in name_lower:
            badges.append({"label": "Hidrasi & Elektrolit", "icon": "fa-water", "type": "badge-sky", "desc": "Membantu memenuhi hidrasi dan keseimbangan elektrolit tubuh"})

        if "kopi" in name_lower or "teh" in name_lower or "matcha" in name_lower:
            badges.append({"label": "Kaya Antioksidan", "icon": "fa-mug-hot", "type": "badge-emerald", "desc": "Mengandung polifenol dan senyawa antioksidan alami"})

        if protein >= 5:
            badges.append({"label": "Tinggi Protein Minuman", "icon": "fa-bottle-water", "type": "badge-purple", "desc": "Pilihan tepat untuk menambah asupan protein praktis"})

        if cals <= 50 and sugar <= 4:
            badges.append({"label": "Rendah Kalori", "icon": "fa-feather", "type": "badge-green", "desc": "Pilihan minuman ringan rendah kalori"})
    else:
        # Badges khusus makanan padat
        if protein >= 12:
            badges.append({"label": "Tinggi Protein", "icon": "fa-dumbbell", "type": "badge-purple", "desc": "Bagus untuk pembentukan otot & rasa kenyang"})
        elif protein >= 6:
            badges.append({"label": "Sumber Protein", "icon": "fa-egg", "type": "badge-blue", "desc": "Mendukung regenerasi sel tubuh"})

        if cals <= 80:
            badges.append({"label": "Rendah Kalori", "icon": "fa-feather", "type": "badge-green", "desc": "Sangat ideal untuk program defisit kalori"})
        elif cals >= 300:
            badges.append({"label": "Padat Energi", "icon": "fa-bolt", "type": "badge-amber", "desc": "Cocok sebagai sumber energi aktivitas fisik"})

        if fiber >= 2.5:
            badges.append({"label": "Tinggi Serat", "icon": "fa-seedling", "type": "badge-emerald", "desc": "Melancarkan pencernaan dan kenyang lebih lama"})

        if fat <= 2.5:
            badges.append({"label": "Rendah Lemak", "icon": "fa-shield-halved", "type": "badge-teal", "desc": "Pilihan ramah kolesterol"})

        if sugar <= 1.0:
            badges.append({"label": "Rendah Gula", "icon": "fa-cubes", "type": "badge-sky", "desc": "Aman untuk menjaga kestabilan gula darah"})
        elif sugar >= 12:
            badges.append({"label": "Tinggi Gula", "icon": "fa-triangle-exclamation", "type": "badge-rose", "desc": "Perhatikan porsi agar tidak berlebihan"})

        if sodium >= 450:
            badges.append({"label": "Perhatian Natrium", "icon": "fa-circle-exclamation", "type": "badge-orange", "desc": "Mengandung garam cukup tinggi"})

    # % AKG (Angka Kecukupan Gizi standar 2000 kcal / hari)
    akg = {
        "calories": min(100, round((cals / 2000) * 100)),
        "protein": min(100, round((protein / 60) * 100)),
        "carbs": min(100, round((carbs / 300) * 100)),
        "fat": min(100, round((fat / 65) * 100)),
        "fiber": min(100, round((fiber / 30) * 100)),
        "sugar": min(100, round((sugar / 50) * 100)),
        "sodium": min(100, round((sodium / 2000) * 100))
    }

    # Estimasi Waktu Olahraga untuk Membakar Kalori
    burn_cals = max(1, cals)
    burn = {
        "walking": max(1, round(burn_cals / 4.5)),    # ~4.5 kcal / menit jalan santai
        "running": max(1, round(burn_cals / 10.0)),   # ~10 kcal / menit lari sedang
        "cycling": max(1, round(burn_cals / 7.5)),    # ~7.5 kcal / menit bersepeda
        "swimming": max(1, round(burn_cals / 8.0))    # ~8.0 kcal / menit berenang
    }

    # Nutri-Score Standar Internasional
    nutri_score = compute_nutri_score(
        item_type,
        item.get("calories", 0),
        item.get("sugar", 0),
        item.get("fat", 0),
        item.get("sodium", 0),
        item.get("protein", 0),
        item.get("fiber", 0)
    )

    return {
        "name": item["name"],
        "item_type": item_type,
        "unit": unit,
        "category": item.get("category", "Umum"),
        "serving": item.get("serving", f"100 {unit}"),
        "portion": portion,
        "calories": cals,
        "protein": protein,
        "carbs": carbs,
        "fat": fat,
        "sugar": sugar,
        "fiber": fiber,
        "sodium": sodium,
        "macro_pct": macro_pct,
        "badges": badges,
        "nutri_score": nutri_score,
        "akg": akg,
        "burn": burn
    }

# Membaca & menyimpan target kalori/hidrasi pengguna
def load_settings():
    default_settings = {"target_calories": 2000, "target_liquid": 2000}
    if not os.path.exists(SETTINGS_FILE):
        return default_settings
    try:
        with open(SETTINGS_FILE, "r", encoding="utf-8") as file:
            data = json.load(file)
            return {
                "target_calories": max(1000, min(6000, int(data.get("target_calories", 2000)))),
                "target_liquid": max(1000, min(6000, int(data.get("target_liquid", 2000))))
            }
    except Exception:
        return default_settings

def save_settings(target_calories, target_liquid):
    settings = {
        "target_calories": max(1000, min(6000, int(round(float(target_calories))))),
        "target_liquid": max(1000, min(6000, int(round(float(target_liquid)))))
    }
    with open(SETTINGS_FILE, "w", encoding="utf-8") as file:
        json.dump(settings, file, indent=4)
    return settings

# Membaca data Diary dari file JSON
def load_diary():
    if not os.path.exists(DIARY_FILE):
        with open(DIARY_FILE, "w", encoding="utf-8") as file:
            json.dump([], file)
        return []
    try:
        with open(DIARY_FILE, "r", encoding="utf-8") as file:
            return json.load(file)
    except Exception:
        return []

# Menghitung ringkasan asupan harian (Makanan, Minuman & Target Hidrasi)
def get_diary_data():
    raw_entries = load_diary()
    enriched_entries = []
    total_cals = 0.0
    total_prot = 0.0
    total_carbs = 0.0
    total_fat = 0.0
    total_liquid_ml = 0.0

    foods_lookup = {f["name"].lower(): f for f in foods}

    for idx, entry in enumerate(raw_entries):
        item_name = entry.get("food", "")
        portion = float(entry.get("portion", 100))
        item_obj = foods_lookup.get(item_name.lower()) or find_food(item_name)

        item_type = "food"
        unit = "g"
        if item_obj:
            item_type = item_obj.get("item_type", "drink" if "ml" in item_obj.get("serving", "") else "food")
            unit = "ml" if item_type == "drink" else "g"
            mult = portion / 100.0
            c = round(item_obj.get("calories", 0) * mult, 1)
            p = round(item_obj.get("protein", 0) * mult, 1)
            cr = round(item_obj.get("carbs", 0) * mult, 1)
            f = round(item_obj.get("fat", 0) * mult, 1)

            if item_type == "drink":
                total_liquid_ml += portion
        else:
            c, p, cr, f = 0.0, 0.0, 0.0, 0.0

        total_cals += c
        total_prot += p
        total_carbs += cr
        total_fat += f

        enriched_entries.append({
            "id": idx,
            "food": item_name,
            "portion": portion,
            "unit": unit,
            "item_type": item_type,
            "date": entry.get("date", date.today().strftime("%d-%m-%Y")),
            "calories": c,
            "protein": p,
            "carbs": cr,
            "fat": f
        })

    settings = load_settings()
    target_calories = settings["target_calories"]
    calorie_pct = min(100, round((total_cals / target_calories) * 100, 1)) if target_calories > 0 else 0

    # Target Asupan Cairan / Hidrasi Harian
    target_liquid = settings["target_liquid"]
    liquid_pct = min(100, round((total_liquid_ml / target_liquid) * 100, 1)) if target_liquid > 0 else 0

    # Persentase kalori makro untuk grafik di Jurnal
    prot_cal = total_prot * 4
    carb_cal = total_carbs * 4
    fat_cal = total_fat * 9
    macro_total_cal = prot_cal + carb_cal + fat_cal
    if macro_total_cal > 0:
        macro_split = {
            "protein": round((prot_cal / macro_total_cal) * 100),
            "carbs": round((carb_cal / macro_total_cal) * 100),
            "fat": max(0, 100 - round((prot_cal / macro_total_cal) * 100) - round((carb_cal / macro_total_cal) * 100))
        }
    else:
        macro_split = {"protein": 0, "carbs": 0, "fat": 0}

    summary = {
        "total_calories": round(total_cals, 1),
        "total_protein": round(total_prot, 1),
        "total_carbs": round(total_carbs, 1),
        "total_fat": round(total_fat, 1),
        "macro_split": macro_split,
        "total_liquid_ml": round(total_liquid_ml),
        "target_liquid": target_liquid,
        "liquid_pct": liquid_pct,
        "target_calories": target_calories,
        "calorie_pct": calorie_pct,
        "remaining_calories": max(0, round(target_calories - total_cals, 1)),
        "entry_count": len(enriched_entries)
    }

    return enriched_entries, summary

# Perbandingan Dua Makanan / Minuman
def compare_items_analysis(item1_name, item2_name):
    item1 = find_food(item1_name)
    item2 = find_food(item2_name)

    if not item1 or not item2:
        return None

    i1_analysis = analyze_nutrition(item1)
    i2_analysis = analyze_nutrition(item2)

    diff = {
        "calories": round(i1_analysis["calories"] - i2_analysis["calories"], 1),
        "protein": round(i1_analysis["protein"] - i2_analysis["protein"], 1),
        "carbs": round(i1_analysis["carbs"] - i2_analysis["carbs"], 1),
        "fat": round(i1_analysis["fat"] - i2_analysis["fat"], 1),
        "fiber": round(i1_analysis["fiber"] - i2_analysis["fiber"], 1),
        "sugar": round(i1_analysis["sugar"] - i2_analysis["sugar"], 1),
        "sodium": round(i1_analysis["sodium"] - i2_analysis["sodium"], 1)
    }

    return {
        "food1": i1_analysis,
        "food2": i2_analysis,
        "diff": diff
    }

# ================= ROUTES =================

# 1. Halaman Utama
@app.route("/")
def home():
    diary_entries, diary_summary = get_diary_data()
    return render_template(
        "index.html",
        diary_entries=diary_entries,
        diary_summary=diary_summary
    )

# 2. Fitur Pencarian & Analisis Nutrisi (Makanan & Minuman)
@app.route("/search", methods=["POST"])
def search():
    query_item = request.form.get("food", "").strip()
    diary_entries, diary_summary = get_diary_data()

    raw_item = find_food(query_item)
    result = analyze_nutrition(raw_item) if raw_item else None
    suggestions = get_food_suggestions(query_item) if not result else []

    return render_template(
        "index.html",
        result=result,
        searched=query_item,
        suggestions=suggestions,
        diary_entries=diary_entries,
        diary_summary=diary_summary,
        active_tab="search"
    )

# 3. Fitur Perbandingan Makanan & Minuman (Comparison)
@app.route("/compare", methods=["POST"])
def compare():
    item1_name = request.form.get("food1", "").strip()
    item2_name = request.form.get("food2", "").strip()
    diary_entries, diary_summary = get_diary_data()

    comparison = compare_items_analysis(item1_name, item2_name)

    return render_template(
        "index.html",
        comparison=comparison,
        compare_searched=True,
        food1_name=item1_name,
        food2_name=item2_name,
        diary_entries=diary_entries,
        diary_summary=diary_summary,
        active_tab="comparison"
    )

# 4. Fitur Kalkulator Porsi & Volume (Portion Calculator)
@app.route("/portion", methods=["POST"])
def portion():
    item_name = request.form.get("food", "").strip()
    portion_size = request.form.get("portion", "100").strip()
    diary_entries, diary_summary = get_diary_data()

    portion_result = None
    try:
        portion_float = float(portion_size)
        if 1 <= portion_float <= 10000:
            food_item = find_food(item_name)
            if food_item:
                portion_result = analyze_nutrition(food_item, portion_float)
    except (ValueError, TypeError):
        portion_result = None

    return render_template(
        "index.html",
        portion_result=portion_result,
        portion_searched=True,
        selected_food=item_name,
        entered_portion=portion_size,
        diary_entries=diary_entries,
        diary_summary=diary_summary,
        active_tab="portion"
    )

# 5. Fitur Daily Diary (Tambah Catatan Makanan / Minuman)
@app.route("/diary", methods=["POST"])
def add_diary():
    item_name = request.form.get("food", "").strip()
    portion = request.form.get("portion", "").strip()

    selected_item = find_food(item_name)

    try:
        portion_val = float(portion)
        if portion_val <= 0 or portion_val > 10000:
            return redirect(url_for("home") + "#diary")
    except ValueError:
        return redirect(url_for("home") + "#diary")

    if selected_item:
        diary_entries = load_diary()
        new_entry = {
            "food": selected_item["name"],
            "portion": portion_val,
            "date": date.today().strftime("%d-%m-%Y")
        }
        diary_entries.append(new_entry)

        with open(DIARY_FILE, "w", encoding="utf-8") as file:
            json.dump(diary_entries, file, indent=4, ensure_ascii=False)

    return redirect(url_for("home") + "#diary")

# 6. Fitur Hapus Entri Diary
@app.route("/diary/delete/<int:entry_id>", methods=["POST"])
def delete_diary(entry_id):
    diary_entries = load_diary()
    if 0 <= entry_id < len(diary_entries):
        diary_entries.pop(entry_id)
        with open(DIARY_FILE, "w", encoding="utf-8") as file:
            json.dump(diary_entries, file, indent=4, ensure_ascii=False)
    return redirect(url_for("home") + "#diary")

# 7. Fitur Bersihkan Semua Diary
@app.route("/diary/clear", methods=["POST"])
def clear_diary():
    with open(DIARY_FILE, "w", encoding="utf-8") as file:
        json.dump([], file, indent=4)
    return redirect(url_for("home") + "#diary")

# 8. API Endpoint untuk Live Search / Lookup Makanan & Minuman
@app.route("/api/food/<path:name>")
def api_food(name):
    item_obj = find_food(name)
    if not item_obj:
        return jsonify({"success": False, "message": "Item not found"}), 404
    analysis = analyze_nutrition(item_obj)
    return jsonify({"success": True, "data": analysis})

# 9. API Endpoint untuk Daftar Semua Makanan & Minuman
@app.route("/api/foods")
def api_foods():
    return jsonify({
        "success": True,
        "count": len(foods),
        "foods_count": len([f for f in foods if f.get("item_type") == "food"]),
        "drinks_count": len([f for f in foods if f.get("item_type") == "drink"]),
        "data": foods
    })

# 10. Fitur Smart Meal Plan Generator
def generate_smart_meal_plan(goal="balanced"):
    plans_pool = {
        "deficit": {
            "title": "Defisit Kalori & Fat Loss",
            "desc": "Target ~1.400 - 1.550 kcal. Tinggi protein & serat alami untuk kenyang lama tanpa kalori berlebih.",
            "breakfast": [("Oatmeal Rebus", 150), ("Telur Rebus", 100)],
            "drink_morning": [("Teh Hijau Tawar", 250), ("Kopi Hitam", 200)],
            "lunch": [("Dada Ayam Panggang", 150), ("Sayur Sop Ayam", 200), ("Nasi Shirataki", 150)],
            "drink_lunch": [("Air Putih / Mineral", 300), ("Infused Water Lemon Mint", 300)],
            "snack": [("Apel", 150), ("Buah Naga", 150), ("Edamame Rebus", 100)],
            "dinner": [("Ikan Salmon Panggang", 140), ("Capcay Goreng", 160)],
            "drink_dinner": [("Air Kelapa Murni", 250), ("Teh Tawar", 250)]
        },
        "bulking": {
            "title": "Tinggi Protein / Muscle Building",
            "desc": "Target ~2.300 - 2.500 kcal dengan protein > 120g untuk pembentukan massa otot optimal.",
            "breakfast": [("Telur Dadar", 100), ("Roti Gandum Utuh", 100), ("Pisang", 100)],
            "drink_morning": [("Susu Sapi Segar", 300), ("Susu Oat (Oat Milk)", 300)],
            "lunch": [("Dada Ayam Rebus", 180), ("Nasi Merah", 200), ("Tempe Goreng", 100)],
            "drink_lunch": [("Susu Kedelai", 300), ("Jus Alpukat", 300)],
            "snack": [("Kacang Almond Panggang", 50), ("Greek Yogurt", 150), ("Pisang", 100)],
            "dinner": [("Sate Taichan Daging Ayam", 160), ("Nasi Putih", 180), ("Tahu Bacem", 100)],
            "drink_dinner": [("Whey Protein Shake", 300), ("Susu Kurma", 250)]
        },
        "balanced": {
            "title": "Gizi Seimbang Nusantara",
            "desc": "Target ~1.850 - 2.000 kcal. Variasi menu tradisional lezat dengan makronutrisi seimbang.",
            "breakfast": [("Bubur Ayam", 250), ("Lontong Sayur Labu", 250)],
            "drink_morning": [("Teh Tawar", 250), ("Kopi Tubruk Manis", 150)],
            "lunch": [("Nasi Liwet", 180), ("Ayam Bakar", 150), ("Sayur Asem", 200)],
            "drink_lunch": [("Air Kelapa Murni", 300), ("Jus Jeruk Murni", 250)],
            "snack": [("Pisang", 100), ("Ubi Cilembu Panggang", 120), ("Salak", 100)],
            "dinner": [("Soto Lamongan", 250), ("Nasi Merah", 150), ("Tempe Bacem", 80)],
            "drink_dinner": [("Wedang Jahe", 200), ("Bandrek", 200)]
        },
        "lowsugar": {
            "title": "Rendah Gula & Ramah Gula Darah",
            "desc": "Target gula < 15g sehari. Sangat ideal untuk menjaga kestabilan glukosa & bebas lonjakan insulin.",
            "breakfast": [("Telur Rebus", 100), ("Alpukat", 120)],
            "drink_morning": [("Kopi Hitam", 200), ("Teh Hijau Tawar", 250)],
            "lunch": [("Ikan Bakar", 160), ("Tumis Kangkung Terasi", 150), ("Nasi Shirataki", 150)],
            "drink_lunch": [("Infused Water Lemon Mint", 300), ("Air Putih / Mineral", 300)],
            "snack": [("Kacang Mete Panggang", 40), ("Timun Segar", 150), ("Tomat Segar", 150)],
            "dinner": [("Dada Ayam Panggang", 160), ("Sayur Sop Ayam", 200)],
            "drink_dinner": [("Liang Teh", 250), ("Teh Tawar", 250)]
        },
        "budget": {
            "title": "Hemat & Praktis (Ala Anak Kos)",
            "desc": "Menu bergizi ekonomis yang mudah ditemukan di warteg & warung makan sekitar.",
            "breakfast": [("Nasi Kuning", 180), ("Telur Ceplok", 60)],
            "drink_morning": [("Teh Manis", 200), ("Kopi Hitam", 200)],
            "lunch": [("Nasi Putih", 180), ("Telur Balado", 90), ("Tahu Goreng", 80), ("Sayur Lodeh", 150)],
            "drink_lunch": [("Teh Tawar", 300), ("Air Putih / Mineral", 300)],
            "snack": [("Pisang Goreng", 80), ("Tempe Mendoan", 80)],
            "dinner": [("Mie Ayam", 200), ("Bakso Sapi", 200)],
            "drink_dinner": [("Wedang Jahe", 200), ("Air Putih / Mineral", 300)]
        }
    }

    selected = plans_pool.get(goal, plans_pool["balanced"])
    meals = []

    def pick_item(pool, slot_key, meal_time, icon):
        if not pool:
            return None
        choice = random.choice(pool)
        food_obj = find_food(choice[0])
        if food_obj:
            analysis = analyze_nutrition(food_obj, portion=choice[1])
            return {"slot_key": slot_key, "meal_time": meal_time, "item": analysis, "icon": icon}
        return None

    slots_spec = [
        ("breakfast", "Sarapan Pagi", "fa-sun"),
        ("drink_morning", "Minuman Pagi", "fa-mug-hot"),
        ("lunch", "Makan Siang", "fa-utensils"),
        ("drink_lunch", "Minuman Siang", "fa-glass-water"),
        ("snack", "Camilan Sore", "fa-apple-whole"),
        ("dinner", "Makan Malam", "fa-moon"),
        ("drink_dinner", "Minuman Malam", "fa-bed")
    ]

    for slot_key, meal_time, icon in slots_spec:
        picked = pick_item(selected[slot_key], slot_key, meal_time, icon)
        if picked:
            meals.append(picked)

    total_cals = sum(m["item"]["calories"] for m in meals)
    total_prot = sum(m["item"]["protein"] for m in meals)
    total_carbs = sum(m["item"]["carbs"] for m in meals)
    total_fat = sum(m["item"]["fat"] for m in meals)
    total_sugar = sum(m["item"]["sugar"] for m in meals)
    total_fiber = sum(m["item"]["fiber"] for m in meals)
    total_liquid = sum(m["item"]["portion"] for m in meals if m["item"]["item_type"] == "drink")

    return {
        "goal": goal,
        "title": selected["title"],
        "desc": selected["desc"],
        "totals": {
            "calories": round(total_cals, 1),
            "protein": round(total_prot, 1),
            "carbs": round(total_carbs, 1),
            "fat": round(total_fat, 1),
            "sugar": round(total_sugar, 1),
            "fiber": round(total_fiber, 1),
            "liquid_ml": round(total_liquid, 1)
        },
        "meals": meals
    }

# 11. Endpoint API Meal Plan & Tukar Slot Menu
@app.route("/api/meal-plan")
def api_meal_plan():
    goal = request.args.get("goal", "balanced")
    plan = generate_smart_meal_plan(goal)
    return jsonify({"success": True, "data": plan})

@app.route("/api/meal-plan/swap")
def api_meal_plan_swap():
    goal = request.args.get("goal", "balanced")
    slot_key = request.args.get("slot", "lunch")
    current_name = request.args.get("current", "").strip().lower()

    # Gunakan pool sesuai goal atau fallback kategori makanan/minuman
    is_drink_slot = "drink" in slot_key
    fresh_plan = generate_smart_meal_plan(goal)
    candidates = [m for m in fresh_plan["meals"] if m["slot_key"] == slot_key]

    # Coba cari item berbeda dari database sesuai tipe (makanan vs minuman)
    matching_type = [
        f for f in foods
        if f.get("item_type") == ("drink" if is_drink_slot else "food")
        and f["name"].lower() != current_name
    ]
    if goal == "deficit":
        pool = [f for f in matching_type if f.get("calories", 0) <= (45 if is_drink_slot else 160)]
    elif goal == "bulking":
        pool = [f for f in matching_type if f.get("protein", 0) >= (3 if is_drink_slot else 12)]
    elif goal == "lowsugar":
        pool = [f for f in matching_type if f.get("sugar", 0) <= 3.0]
    else:
        pool = matching_type

    if not pool:
        pool = matching_type

    if pool:
        chosen = random.choice(pool)
        portion = 250 if is_drink_slot else 150
        item_analysis = analyze_nutrition(chosen, portion=portion)
        meta = candidates[0] if candidates else {"meal_time": "Menu Pengganti", "icon": "fa-utensils"}
        return jsonify({
            "success": True,
            "data": {
                "slot_key": slot_key,
                "meal_time": meta["meal_time"],
                "icon": meta["icon"],
                "item": item_analysis
            }
        })
    return jsonify({"success": False, "message": "Tidak ada menu pengganti"}), 404

# 12. Endpoint API Racik Menu / Mix & Match Meal Builder
@app.route("/api/combo-analyze", methods=["POST"])
def api_combo_analyze():
    data = request.get_json() or {}
    items = data.get("items", [])
    if not items:
        return jsonify({"success": False, "message": "Daftar menu kosong"}), 400

    analyzed_items = []
    tot_cal = tot_prot = tot_carb = tot_fat = tot_sug = tot_fib = tot_sod = 0.0
    tot_weight_food = tot_vol_drink = 0.0

    for entry in items:
        name = entry.get("food", "")
        try:
            portion = float(entry.get("portion", 100))
            if portion <= 0 or portion > 5000:
                continue
        except (ValueError, TypeError):
            continue

        obj = find_food(name)
        if not obj:
            continue

        res = analyze_nutrition(obj, portion=portion)
        analyzed_items.append(res)
        tot_cal += res["calories"]
        tot_prot += res["protein"]
        tot_carb += res["carbs"]
        tot_fat += res["fat"]
        tot_sug += res["sugar"]
        tot_fib += res["fiber"]
        tot_sod += res["sodium"]
        if res["item_type"] == "drink":
            tot_vol_drink += portion
        else:
            tot_weight_food += portion

    if not analyzed_items:
        return jsonify({"success": False, "message": "Menu tidak valid"}), 400

    # Hitung rasio makro total
    p_cal, c_cal, f_cal = tot_prot * 4, tot_carb * 4, tot_fat * 9
    m_total = p_cal + c_cal + f_cal
    if m_total > 0:
        p_pct = round((p_cal / m_total) * 100)
        c_pct = round((c_cal / m_total) * 100)
        f_pct = max(0, 100 - p_pct - c_pct)
    else:
        p_pct = c_pct = f_pct = 0

    # Normalisasi per 100g/ml untuk Nutri-Score gabungan
    total_mass = max(100.0, tot_weight_food + tot_vol_drink)
    scale = 100.0 / total_mass
    combo_score = compute_nutri_score(
        "food" if tot_weight_food > 0 else "drink",
        tot_cal * scale,
        tot_sug * scale,
        tot_fat * scale,
        tot_sod * scale,
        tot_prot * scale,
        tot_fib * scale
    )

    return jsonify({
        "success": True,
        "data": {
            "items": analyzed_items,
            "totals": {
                "calories": round(tot_cal, 1),
                "protein": round(tot_prot, 1),
                "carbs": round(tot_carb, 1),
                "fat": round(tot_fat, 1),
                "sugar": round(tot_sug, 1),
                "fiber": round(tot_fib, 1),
                "sodium": round(tot_sod, 1),
                "food_gram": round(tot_weight_food),
                "drink_ml": round(tot_vol_drink)
            },
            "macro_pct": {"protein": p_pct, "carbs": c_pct, "fat": f_pct},
            "nutri_score": combo_score
        }
    })

# 13. Endpoint API Simpan Banyak Menu Sekaligus ke Jurnal
@app.route("/api/diary/bulk", methods=["POST"])
def api_diary_bulk():
    data = request.get_json() or {}
    items = data.get("items", [])
    if not items:
        return jsonify({"success": False, "message": "Tidak ada menu untuk disimpan"}), 400

    diary_entries = load_diary()
    added = 0
    today_str = date.today().strftime("%d-%m-%Y")

    for entry in items:
        item_name = str(entry.get("food", "")).strip()
        try:
            portion_val = float(entry.get("portion", 100))
        except (ValueError, TypeError):
            continue
        if portion_val <= 0 or portion_val > 10000:
            continue
        selected_item = find_food(item_name)
        if selected_item:
            diary_entries.append({
                "food": selected_item["name"],
                "portion": portion_val,
                "date": today_str
            })
            added += 1

    if added > 0:
        with open(DIARY_FILE, "w", encoding="utf-8") as file:
            json.dump(diary_entries, file, indent=4, ensure_ascii=False)

    return jsonify({"success": True, "added": added})

# 14. Endpoint API Update Target Kalori & Hidrasi Harian
@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    if request.method == "POST":
        data = request.get_json() or {}
        current = load_settings()
        new_cal = data.get("target_calories", current["target_calories"])
        new_liq = data.get("target_liquid", current["target_liquid"])
        try:
            updated = save_settings(new_cal, new_liq)
            return jsonify({"success": True, "data": updated})
        except (ValueError, TypeError):
            return jsonify({"success": False, "message": "Nilai target tidak valid"}), 400
    return jsonify({"success": True, "data": load_settings()})

# 15. Fitur Export CSV Jurnal Harian
@app.route("/diary/export")
def export_diary_csv():
    import csv
    import io
    from flask import Response

    diary_entries, diary_summary = get_diary_data()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Tanggal", "Menu", "Kategori", "Porsi", "Satuan", "Kalori (kcal)", "Protein (g)", "Karbohidrat (g)", "Lemak (g)"])
    for e in diary_entries:
        writer.writerow([
            e["date"],
            e["food"],
            "Minuman" if e["item_type"] == "drink" else "Makanan",
            e["portion"],
            e["unit"],
            e["calories"],
            e["protein"],
            e["carbs"],
            e["fat"]
        ])
    writer.writerow([])
    writer.writerow(["TOTAL", "", "", "", "", diary_summary["total_calories"], diary_summary["total_protein"], diary_summary["total_carbs"], diary_summary["total_fat"]])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=jurnal_nutriscan.csv"}
    )

if __name__ == "__main__":
    app.run(debug=True)
