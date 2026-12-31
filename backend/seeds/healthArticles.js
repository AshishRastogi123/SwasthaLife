require("dotenv").config();
const path = require("path");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const HealthArticle = require("../models/HealthArticle");

const topics = [
  ["Understanding Diabetes", "मधुमेह को समझें", "Diabetes", "Diabetes is a condition that affects blood sugar regulation. Learn about symptoms, prevention, and when to seek care.", "मधुमेह एक ऐसी स्थिति है जो रक्त शर्करा के नियंत्रण को प्रभावित करती है। लक्षण, बचाव और चिकित्सा सलाह कब लें, जानें.", ["diabetes", "madhumeh", "मधुमेह"]],
  ["Understanding High Blood Pressure", "उच्च रक्तचाप को समझें", "Heart Health", "High blood pressure often has no obvious symptoms. Regular measurement and clinical guidance can help monitor it.", "उच्च रक्तचाप में अक्सर स्पष्ट लक्षण नहीं होते। नियमित नाप और डॉक्टर की सलाह इसे समझने में मदद कर सकती है.", ["blood pressure", "bp", "रक्तचाप", "blud preshar"]],
  ["Heart Disease Awareness", "हृदय रोग जागरूकता", "Heart Health", "Heart disease risk can be reduced through informed lifestyle choices and timely medical care.", "जानकारीपूर्ण जीवनशैली और समय पर चिकित्सा सहायता से हृदय रोग के जोखिम को कम किया जा सकता है.", ["heart disease", "हृदय रोग", "dil ki bimari"]],
  ["Heart-Healthy Eating", "हृदय के लिए स्वस्थ आहार", "Nutrition & Diet", "Balanced meals with vegetables, fruits, whole grains, and limited processed foods support heart health.", "सब्ज़ियाँ, फल, साबुत अनाज और कम प्रोसेस्ड भोजन हृदय स्वास्थ्य के लिए सहायक हो सकते हैं.", ["heart healthy diet", "हृदय आहार"]],
  ["Cholesterol Awareness", "कोलेस्ट्रॉल जागरूकता", "Heart Health", "Cholesterol is measured through blood testing. Discuss results and risk factors with a qualified clinician.", "कोलेस्ट्रॉल की जांच रक्त परीक्षण से होती है। परिणाम और जोखिम कारकों पर योग्य चिकित्सक से चर्चा करें.", ["cholesterol", "कोलेस्ट्रॉल"]],
  ["Healthy Weight Management", "स्वस्थ वजन प्रबंधन", "Nutrition & Diet", "Sustainable weight management combines appropriate nutrition, movement, sleep, and clinical support.", "स्थायी वजन प्रबंधन में संतुलित पोषण, सक्रियता, नींद और आवश्यकता होने पर चिकित्सा सहायता शामिल होती है.", ["weight", "वजन", "motapa"]],
  ["Balanced Indian Diet", "संतुलित भारतीय आहार", "Nutrition & Diet", "A varied Indian diet can include cereals, pulses, vegetables, fruits, dairy or alternatives, and healthy fats.", "विविध भारतीय आहार में अनाज, दाल, सब्ज़ियाँ, फल, दूध या विकल्प और स्वस्थ वसा शामिल हो सकते हैं.", ["indian diet", "भारतीय आहार"]],
  ["Importance of Physical Activity", "शारीरिक गतिविधि का महत्व", "Fitness & Yoga", "Regular movement can support general health. Choose activities suitable for your age and clinical needs.", "नियमित गतिविधि सामान्य स्वास्थ्य में सहायक हो सकती है। उम्र और चिकित्सकीय जरूरत के अनुसार विकल्प चुनें.", ["exercise", "व्यायाम", "kasrat"]],
  ["Stress Management", "तनाव प्रबंधन", "Mental Health", "Healthy routines, social support, sleep, and breathing practices may help manage everyday stress.", "स्वस्थ दिनचर्या, सामाजिक सहयोग, नींद और श्वसन अभ्यास रोज़मर्रा के तनाव में मदद कर सकते हैं.", ["stress", "तनाव"]],
  ["Understanding Anxiety", "चिंता को समझें", "Mental Health", "Persistent worry can affect sleep and daily life. Professional support can help assess and manage anxiety.", "लगातार चिंता नींद और दैनिक जीवन पर असर डाल सकती है। पेशेवर सहायता मूल्यांकन और प्रबंधन में मदद कर सकती है.", ["anxiety", "चिंता"]],
  ["Depression Awareness", "अवसाद जागरूकता", "Mental Health", "Depression is a health condition, not a personal weakness. Persistent low mood warrants professional support.", "अवसाद एक स्वास्थ्य स्थिति है, व्यक्तिगत कमजोरी नहीं। लगातार उदासी के लिए पेशेवर सहायता उचित है.", ["depression", "अवसाद"]],
  ["Healthy Sleep Habits", "स्वस्थ नींद की आदतें", "Sleep & Lifestyle", "A regular sleep schedule and a calm sleep environment may support better rest.", "नियमित सोने का समय और शांत वातावरण बेहतर आराम में सहायक हो सकते हैं.", ["sleep", "नींद", "neend"]],
  ["Hydration and Health", "जल और स्वास्थ्य", "Nutrition & Diet", "Fluid needs vary by person and climate. Drink according to thirst and follow clinician advice when medically restricted.", "पानी की जरूरत व्यक्ति और मौसम के अनुसार बदलती है। प्यास के अनुसार पिएँ और चिकित्सकीय प्रतिबंध पर डॉक्टर की सलाह लें.", ["hydration", "पानी", "dehydration"]],
  ["Anaemia Awareness", "एनीमिया जागरूकता", "Common Diseases", "Anaemia may cause fatigue or weakness and should be investigated rather than assumed or self-treated.", "एनीमिया से थकान या कमजोरी हो सकती है; अनुमान या स्वयं उपचार के बजाय जांच करनी चाहिए.", ["anaemia", "एनीमिया", "khun ki kami"]],
  ["Thyroid Disorders", "थायरॉइड विकार", "Common Diseases", "Thyroid disorders are diagnosed through symptoms and appropriate blood tests interpreted by a clinician.", "थायरॉइड विकार का निदान लक्षण और उपयुक्त रक्त परीक्षण से चिकित्सक द्वारा किया जाता है.", ["thyroid", "थायरॉइड"]],
  ["Dengue Prevention", "डेंगू से बचाव", "Preventive Care", "Prevent mosquito breeding, use protection, and seek medical assessment for fever, pain, or warning signs.", "मच्छर के प्रजनन से बचें, सुरक्षा उपाय अपनाएँ और बुखार या चेतावनी संकेत पर चिकित्सा सहायता लें.", ["dengue", "डेंगू"]],
  ["Malaria Prevention", "मलेरिया से बचाव", "Preventive Care", "Mosquito prevention and timely testing are important if fever occurs in a risk area.", "जोखिम वाले क्षेत्र में बुखार होने पर मच्छर से बचाव और समय पर जांच महत्वपूर्ण है.", ["malaria", "मलेरिया"]],
  ["Common Cold and Flu", "सामान्य सर्दी और फ्लू", "Common Diseases", "Colds and flu are respiratory infections. Rest, fluids, and prompt medical care for warning signs are important.", "सर्दी और फ्लू श्वसन संक्रमण हैं। आराम, पानी और चेतावनी संकेत पर तुरंत सहायता महत्वपूर्ण है.", ["cold", "flu", "सर्दी", "जुकाम"]],
  ["Asthma Awareness", "दमा जागरूकता", "Common Diseases", "Asthma symptoms vary. Follow a clinician's action plan and seek emergency help for severe breathing difficulty.", "दमा के लक्षण बदल सकते हैं। चिकित्सक की योजना का पालन करें और गंभीर सांस की कठिनाई पर आपात सहायता लें.", ["asthma", "दमा"]],
  ["Women's Health Awareness", "महिला स्वास्थ्य जागरूकता", "Women's Health", "Regular preventive care, respectful screening, and timely attention to symptoms support women's health.", "निवारक देखभाल, उचित जांच और लक्षणों पर समय पर ध्यान महिला स्वास्थ्य में सहायक है.", ["women's health", "महिला स्वास्थ्य"]],
  ["Child Nutrition", "बाल पोषण", "Child Health", "Children need age-appropriate, varied nutrition and regular growth monitoring.", "बच्चों को उम्र के अनुसार विविध पोषण और नियमित वृद्धि निगरानी की जरूरत होती है.", ["child nutrition", "बाल पोषण"]],
  ["Preventive Health Checkups", "निवारक स्वास्थ्य जांच", "Preventive Care", "Screening choices depend on age, risk, history, and local guidance. Discuss a suitable plan with a clinician.", "जांच की आवश्यकता उम्र, जोखिम, इतिहास और स्थानीय दिशा-निर्देशों पर निर्भर करती है। डॉक्टर से योजना बनाएं.", ["checkup", "जांच", "screening"]],
  ["Tobacco and Heart Health", "तंबाकू और हृदय स्वास्थ्य", "Heart Health", "Avoiding tobacco reduces cardiovascular risk. A clinician or quit-support service can help with cessation.", "तंबाकू छोड़ने से हृदय संबंधी जोखिम कम होता है। डॉक्टर या सहायता सेवा मदद कर सकती है.", ["tobacco", "तंबाकू", "smoking"]],
  ["Understanding PCOS", "PCOS को समझें", "Women's Health", "PCOS is a hormonal and metabolic condition that should be evaluated and managed by a qualified clinician.", "PCOS एक हार्मोनल और मेटाबोलिक स्थिति है जिसका मूल्यांकन और प्रबंधन योग्य चिकित्सक से करें.", ["pcos", "पीसीओएस"]],
  ["Basic First Aid Awareness", "प्राथमिक चिकित्सा की बुनियादी जानकारी", "First Aid", "Basic first aid means calling for help, keeping a person safe, and avoiding actions outside your training.", "प्राथमिक चिकित्सा में सहायता बुलाना, व्यक्ति की सुरक्षा और प्रशिक्षण से बाहर कार्रवाई न करना शामिल है.", ["first aid", "प्राथमिक चिकित्सा"]],
];

const categoryIcons = {
  "Heart Health": "bi-heart-pulse",
  "Diabetes": "bi-droplet",
  "Nutrition & Diet": "bi-apple",
};

async function seed() {
  await connectDB();
  let created = 0;
  let skipped = 0;
  for (const [titleEn, titleHi, category, summaryEn, summaryHi, keywords] of topics) {
    const slug = titleEn.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const existing = await HealthArticle.findOne({ slug }).lean();
    if (existing) {
      skipped += 1;
      continue;
    }
    await HealthArticle.create({
      title: { en: titleEn, hi: titleHi },
      slug,
      category,
      summary: { en: summaryEn, hi: summaryHi },
      contentSections: [
        { id: "overview", title: { en: "Overview", hi: "परिचय" }, body: { en: summaryEn, hi: summaryHi }, order: 1 },
      ],
      tags: [category],
      keywords: { en: keywords.filter((word) => /^[A-Za-z\s]+$/.test(word)), hi: keywords.filter((word) => /[\u0900-\u097F]/u.test(word)), hinglish: keywords },
      readingTime: 2,
      featured: false,
      publicationStatus: "draft",
      indexable: false,
      references: [
        { title: "World Health Organization health topics", url: "https://www.who.int/health-topics", organization: "WHO" },
        { title: "MedlinePlus health topics", url: "https://medlineplus.gov/", organization: "National Library of Medicine" },
      ],
    });
    created += 1;
  }
  console.log(`Health article seed complete: ${created} created, ${skipped} existing/draft-preserved.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("Health article seed failed:", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
