# -*- coding: utf-8 -*-
"""
Translation & Devanagari Transliteration Service for CSN Bhoomi.

Automatically converts English user names, farm names, owner names, locations
(state, district, taluka, village), and notes into Hindi (hi) and Marathi (mr)
immediately when records are created or updated, and supports batch backfilling.
"""
from __future__ import annotations

import re
from typing import Any

# Common States, Maharashtra Districts, Talukas & Agricultural Terms
# Format: lower_word -> (hindi, marathi)
KNOWN_TERMS: dict[str, tuple[str, str]] = {
    # States
    "maharashtra": ("महाराष्ट्र", "महाराष्ट्र"),
    "india": ("भारत", "भारत"),
    "karnataka": ("कर्नाटक", "कर्नाटक"),
    "gujarat": ("गुजरात", "गुजरात"),
    "madhya pradesh": ("मध्य प्रदेश", "मध्य प्रदेश"),
    "telangana": ("तेलंगाना", "तेलंगणा"),

    # Maharashtra Districts
    "pune": ("पुणे", "पुणे"),
    "mumbai": ("मुंबई", "मुंबई"),
    "thane": ("ठाणे", "ठाणे"),
    "palghar": ("पालघर", "पालघर"),
    "raigad": ("रायगढ़", "रायगड"),
    "ratnagiri": ("रत्नागिरी", "रत्नागिरी"),
    "sindhudurg": ("सिंधुदुर्ग", "सिंधुदुर्ग"),
    "nashik": ("नाशिक", "नाशिक"),
    "dhule": ("धुले", "धुळे"),
    "nandurbar": ("नंदुरबार", "नंदुरबार"),
    "jalgaon": ("जलगांव", "जळगाव"),
    "ahmednagar": ("अहमदनगर", "अहमदनगर"),
    "ahilyanagar": ("अहिल्यानगर", "अहिल्यानगर"),
    "satara": ("सातारा", "सातारा"),
    "sangli": ("सांगली", "सांगली"),
    "solapur": ("सोलापुर", "सोलापूर"),
    "kolhapur": ("कोल्हापुर", "कोल्हापूर"),
    "aurangabad": ("औरंगाबाद", "औरंगाबाद"),
    "chhatrapati sambhajinagar": ("छत्रपति संभाजीनगर", "छत्रपती संभाजीनगर"),
    "jalna": ("जालना", "जालना"),
    "beed": ("बीड", "बीड"),
    "latur": ("लातूर", "लातूर"),
    "osmanabad": ("उस्मानाबाद", "उस्मानाबाद"),
    "dharashiv": ("धाराशिव", "धाराशिव"),
    "nanded": ("नांदेड़", "नांदेड"),
    "parbhani": ("परभणी", "परभणी"),
    "hingoli": ("हिंगोली", "हिंगोली"),
    "buldhana": ("बुलढाणा", "बुलढाणा"),
    "akola": ("अकोला", "अकोला"),
    "washim": ("वाशिम", "वाशिम"),
    "amravati": ("अमरावती", "अमरावती"),
    "yavatmal": ("यवतमाल", "यवतमाळ"),
    "wardha": ("वर्धा", "वर्धा"),
    "nagpur": ("नागपुर", "नागपूर"),
    "bhandara": ("भंडारा", "भंडारा"),
    "gondia": ("गोंदिया", "गोंदिया"),
    "chandrapur": ("चंद्रपुर", "चंद्रपूर"),
    "gadchiroli": ("गडचिरोली", "गडचिरोली"),

    # Popular Talukas & Towns
    "baramati": ("बारामती", "बारामती"),
    "indapur": ("इंदापुर", "इंदापूर"),
    "daund": ("दौंड", "दौंड"),
    "shirur": ("शिरूर", "शिरूर"),
    "khed": ("खेड़", "खेड"),
    "junnar": ("जुन्नर", "जुन्नर"),
    "ambegaon": ("आंबेगांव", "आंबेगाव"),
    "maval": ("मावल", "मावळ"),
    "mulshi": ("मुलशी", "मुळशी"),
    "bhor": ("भोर", "भोर"),
    "velhe": ("वेल्हे", "वेल्हे"),
    "purandar": ("पुरंदर", "पुरंदर"),
    "haveli": ("हवेली", "हवेली"),
    "karad": ("कराड", "कराड"),
    "wai": ("वाई", "वाई"),
    "phaltan": ("फलटण", "फलटण"),
    "niphad": ("निफाड", "निफाड"),
    "sinnar": ("सिन्नर", "सिन्नर"),
    "malegaon": ("मालेगांव", "मालेगाव"),
    "kopargaon": ("कोपरगांव", "कोपरगाव"),
    "rahuri": ("राहुरी", "राहुरी"),
    "shrirampur": ("श्रीरामपुर", "श्रीरामपूर"),
    "sangamner": ("संगमनेर", "संगमनेर"),
    "pandharpur": ("पंढरपुर", "पंढरपूर"),
    "barshi": ("बार्शी", "बार्शी"),
    "miraj": ("मिरज", "मिरज"),
    "karvir": ("करवीर", "करवीर"),

    # Agricultural / Farm Naming Words
    "farm": ("खेत", "शेत"),
    "farms": ("खेत", "शेते"),
    "field": ("खेत", "शेत"),
    "land": ("ज़मीन", "जमीन"),
    "plot": ("प्लॉट", "प्लॉट"),
    "shivar": ("शिवार", "शिवार"),
    "wadi": ("वाड़ी", "वाडी"),
    "gaon": ("गांव", "गाव"),
    "village": ("गांव", "गाव"),
    "nagar": ("नगर", "नगर"),
    "pur": ("पुर", "पूर"),
    "north": ("उत्तर", "उत्तर"),
    "south": ("दक्षिण", "दक्षिण"),
    "east": ("पूर्व", "पूर्व"),
    "west": ("पश्चिम", "पश्चिम"),
    "new": ("नया", "नवीन"),
    "old": ("पुराना", "जुना"),
    "main": ("मुख्य", "मुख्य"),
    "green": ("हरा", "हिरवा"),
    "black": ("काला", "काळा"),
    "red": ("लाल", "लाल"),
    "soil": ("मिट्टी", "माती"),
    "water": ("पानी", "पाणी"),
    "well": ("कुआं", "विहीर"),
    "borewell": ("बोरवेल", "बोरवेल"),
    "canal": ("नहर", "कालवा"),
    "drip": ("ड्रिप", "ठिबक"),
    "irrigated": ("सिंचित", "बागायती"),
    "rainfed": ("वर्षा आधारित", "जिरायती"),
    "shri": ("श्री", "श्री"),
    "sai": ("साईं", "साई"),
    "ganesh": ("गणेश", "गणेश"),
    "krishna": ("कृष्णा", "कृष्णा"),
    "godavari": ("गोदावरी", "गोदावरी"),
    "kaveri": ("कावेरी", "कावेरी"),
    "laxmi": ("लक्ष्मी", "लक्ष्मी"),
    "lakshmi": ("लक्ष्मी", "लक्ष्मी"),
    "kisan": ("किसान", "शेतकरी"),
    "farmer": ("किसान", "शेतकरी"),
    "patil": ("पाटील", "पाटील"),
    "deshmukh": ("देशमुख", "देशमुख"),
    "kulkarni": ("कुलकर्णी", "कुलकर्णी"),
    "joshi": ("जोशी", "जोशी"),
    "sharma": ("शर्मा", "शर्मा"),
    "verma": ("वर्मा", "वर्मा"),
    "kumar": ("कुमार", "कुमार"),
    "singh": ("सिंह", "सिंग"),
    "yadav": ("यादव", "यादव"),
    "pawar": ("पवार", "पवार"),
    "shinde": ("शिंदे", "शिंदे"),
    "jadhav": ("जाधव", "जाधव"),
    "kadam": ("कदम", "कदम"),
    "more": ("मोरे", "मोरे"),
    "chavan": ("चव्हाण", "चव्हाण"),
    "gaikwad": ("गायकवाड़", "गायकवाड"),
    "mane": ("माने", "माने"),
    "bhosale": ("भोसले", "भोसले"),
    "sawant": ("सावंत", "सावंत"),
    "kale": ("काले", "काळे"),
    "aditya": ("आदित्य", "आदित्य"),
    "rahul": ("राहुल", "राहुल"),
    "amit": ("अमित", "अमित"),
    "priya": ("प्रिया", "प्रिया"),
    "sunil": ("सुनील", "सुनील"),
    "anil": ("अनिल", "अनिल"),
    "rajesh": ("राजेश", "राजेश"),
    "suresh": ("सुरेश", "सुरेश"),
    "ramesh": ("रमेश", "रमेश"),
    "mahesh": ("महेश", "महेश"),
    "ganesh": ("गणेश", "गणेश"),
    "sachin": ("सचिन", "सचिन"),
    "vijay": ("विजय", "विजय"),
    "ajay": ("अजय", "अजय"),
    "sanjay": ("संजय", "संजय"),
    "deepak": ("दीपक", "दीपक"),
    "prakash": ("प्रकाश", "प्रकाश"),
    "sandip": ("संदीप", "संदीप"),
    "sandeep": ("संदीप", "संदीप"),
    "rohit": ("रोहित", "रोहित"),
    "ankit": ("अंकित", "अंकित"),
    "vikram": ("विक्रम", "विक्रम"),
    "pooja": ("पूजा", "पूजा"),
    "neha": ("नेहा", "नेहा"),
    "sneha": ("स्नेहा", "स्नेहा"),
    "anita": ("अनिता", "अनिता"),
    "sunita": ("सुनीता", "सुनीता"),
}

# Phonetic English -> Devanagari tables for general transliteration
_CONSONANTS: list[tuple[str, str]] = [
    ("ksh", "क्ष"),
    ("gny", "ज्ञ"),
    ("dny", "ज्ञ"),
    ("shr", "श्र"),
    ("chh", "छ"),
    ("kh", "ख"),
    ("gh", "घ"),
    ("ch", "च"),
    ("jh", "झ"),
    ("th", "थ"),
    ("dh", "ध"),
    ("ph", "फ"),
    ("bh", "भ"),
    ("sh", "श"),
    ("zh", "झ"),
    ("k", "क"),
    ("g", "ग"),
    ("c", "क"),
    ("j", "ज"),
    ("t", "त"),
    ("d", "द"),
    ("n", "न"),
    ("p", "प"),
    ("f", "फ"),
    ("b", "ब"),
    ("m", "म"),
    ("y", "य"),
    ("r", "र"),
    ("l", "ल"),
    ("v", "व"),
    ("w", "व"),
    ("s", "स"),
    ("h", "ह"),
    ("z", "ज"),
    ("q", "क"),
    ("x", "क्स"),
]

_VOWELS_INDEP: list[tuple[str, str]] = [
    ("aa", "आ"),
    ("ai", "ऐ"),
    ("au", "औ"),
    ("ee", "ई"),
    ("oo", "ऊ"),
    ("ou", "औ"),
    ("a", "अ"),
    ("e", "ए"),
    ("i", "इ"),
    ("o", "ओ"),
    ("u", "उ"),
]

_VOWELS_MATRA: list[tuple[str, str]] = [
    ("aa", "ा"),
    ("ai", "ै"),
    ("au", "ौ"),
    ("ee", "ी"),
    ("oo", "ू"),
    ("ou", "ौ"),
    ("a", "ा"),
    ("e", "े"),
    ("i", "ि"),
    ("o", "ो"),
    ("u", "ु"),
]

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def _contains_devanagari(text: str) -> bool:
    return bool(_DEVANAGARI_RE.search(text))


def transliterate_word_to_devanagari(word: str) -> str:
    """Phonetic English-to-Devanagari transliterator for Indian names & places."""
    if not word:
        return word
    if _contains_devanagari(word):
        return word
    if not re.search(r"[A-Za-z]", word):
        return word

    s = word.lower()
    out: list[str] = []
    i = 0
    n = len(s)

    while i < n:
        ch = s[i]
        if not ch.isalpha():
            out.append(word[i])
            i += 1
            continue

        # At start of word or after non-consonant, check independent vowels
        if i == 0:
            matched_v = False
            for pat, dev in _VOWELS_INDEP:
                if s.startswith(pat, i):
                    out.append(dev)
                    i += len(pat)
                    matched_v = True
                    break
            if matched_v:
                continue

        # Check consonants
        matched_c = False
        for pat, dev in _CONSONANTS:
            if s.startswith(pat, i):
                i += len(pat)
                # Check if followed by a vowel matra
                matched_m = False
                for vpat, matra in _VOWELS_MATRA:
                    if s.startswith(vpat, i):
                        # Short 'a' is inherent in Devanagari consonant unless 'aa'
                        if vpat == "a":
                            # Keep inherent 'a' (no extra matra) unless at end of short name?
                            # Actually in Indian English names (Rama, Priya, Pooja), trailing 'a' is often 'ा'
                            if i + 1 == n:
                                out.append(dev + "ा")
                            else:
                                out.append(dev)
                        else:
                            out.append(dev + matra)
                        i += len(vpat)
                        matched_m = True
                        break
                if not matched_m:
                    # Consonant followed by another consonant (not end of word) -> halant or inherent
                    if i < n and s[i].isalpha():
                        # Nasal 'n' or 'm' before consonant -> anusvara
                        if pat in ("n", "m"):
                            out.append("ं")
                        else:
                            out.append(dev)
                    else:
                        out.append(dev)
                matched_c = True
                break

        if matched_c:
            continue

        # Remaining vowel mid-word after another vowel
        matched_v = False
        for pat, dev in _VOWELS_INDEP:
            if s.startswith(pat, i):
                out.append(dev)
                i += len(pat)
                matched_v = True
                break
        if matched_v:
            continue

        out.append(word[i])
        i += 1

    return "".join(out)


def convert_text_to_hi_mr(text: str | None) -> tuple[str | None, str | None]:
    """
    Convert an English string (name, place, or short note) into (hindi, marathi).
    Preserves already-Devanagari strings as-is.
    """
    if text is None:
        return None, None
    cleaned = text.strip()
    if not cleaned:
        return cleaned, cleaned
    if _contains_devanagari(cleaned):
        return cleaned, cleaned

    # Whole-phrase match first (e.g., "chhatrapati sambhajinagar", "madhya pradesh")
    lower_full = cleaned.lower()
    if lower_full in KNOWN_TERMS:
        return KNOWN_TERMS[lower_full]

    # Tokenize preserving spaces & punctuation
    tokens = re.findall(r"[A-Za-z]+|[^A-Za-z]+", cleaned)
    hi_parts: list[str] = []
    mr_parts: list[str] = []

    for tok in tokens:
        if not tok.isalpha():
            hi_parts.append(tok)
            mr_parts.append(tok)
            continue
        low = tok.lower()
        if low in KNOWN_TERMS:
            hi_val, mr_val = KNOWN_TERMS[low]
            hi_parts.append(hi_val)
            mr_parts.append(mr_val)
        else:
            dev = transliterate_word_to_devanagari(tok)
            hi_parts.append(dev)
            mr_parts.append(dev)

    return "".join(hi_parts), "".join(mr_parts)


def build_user_translations(data: dict[str, Any]) -> dict[str, str | None]:
    """Given user fields (full_name, state, district), return *_hi and *_mr fields."""
    out: dict[str, str | None] = {}
    for field in ("full_name", "state", "district"):
        if field in data and data[field] is not None:
            hi_val, mr_val = convert_text_to_hi_mr(str(data[field]))
            out[f"{field}_hi"] = hi_val
            out[f"{field}_mr"] = mr_val
    return out


def build_farm_translations(data: dict[str, Any]) -> dict[str, str | None]:
    """Given farm fields (name, owner_name, state, district, taluka, village, notes), return *_hi and *_mr fields."""
    out: dict[str, str | None] = {}
    for field in ("name", "owner_name", "state", "district", "taluka", "village", "notes"):
        if field in data and data[field] is not None:
            hi_val, mr_val = convert_text_to_hi_mr(str(data[field]))
            out[f"{field}_hi"] = hi_val
            out[f"{field}_mr"] = mr_val
    return out
