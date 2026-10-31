import React, { useState, useEffect } from 'react';
import {
  X,
  Store,
  ShoppingCart,
  Building2,
  Factory,
  Smartphone,
  Shirt,
  Sparkle,
  Wrench,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ScanLine,
  Scale,
  QrCode,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Receipt,
  Boxes,
  Users,
  ShieldCheck,
  ChevronRight,
  PlayCircle,
  Clock,
  Printer,
  Globe,
} from 'lucide-react';

export type IndustryKey =
  | 'kirana'
  | 'supermarket'
  | 'wholesale'
  | 'manufacturing'
  | 'electronics'
  | 'clothing'
  | 'jewellery'
  | 'services';

export interface IndustryGuideStep {
  number: string;
  title: string;
  hindiTitle: string;
  desc: string;
  descEn?: string;
  photo: string;
  photoAlt: string;
  photoCaption: string;
  photoCaptionEn?: string;
  bulletPoints: string[];
  bulletPointsEn?: string[];
  highlight: string;
  highlightEn?: string;
}

export interface IndustryGuideData {
  id: IndustryKey;
  title: string;
  hindiTitle: string;
  badge: string;
  badgeEn?: string;
  desc: string;
  descEn?: string;
  heroImage: string;
  heroImageCaption: string;
  heroImageCaptionEn?: string;
  icon: React.ComponentType<{ className?: string }>;
  tagline: string;
  taglineEn?: string;
  summary: string;
  summaryEn?: string;
  steps: IndustryGuideStep[];
  keyBenefits: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    titleEn?: string;
    detail: string;
    detailEn?: string;
  }[];
  popularItems: string[];
  popularItemsEn?: string[];
}

export const INDUSTRIES_DATA: Record<IndustryKey, IndustryGuideData> = {
  kirana: {
    id: 'kirana',
    title: 'Grocery & Kirana Stores',
    hindiTitle: 'किराना और जनरल स्टोर',
    badge: 'सबसे लोकप्रिय • Kirana Special',
    badgeEn: 'Most Popular • Kirana Special',
    icon: Store,
    desc: 'बारकोड स्कैनिंग, वजन वाले सामान (किलो/ग्राम), ग्राहक का उधार खाता और 3 सेकंड में बिल',
    descEn: 'Barcode scanning, loose weighing items, WhatsApp Udhaar Khata, and 3-second billing',
    tagline: 'पुरानी लाल डायरी और कैलकुलेटर बंद — अब किराना दुकान चलाएं डिजिटल और स्मार्ट अंदाज में',
    taglineEn: 'Say Goodbye to Old Red Ledgers & Calculators — Run Your Kirana Store Smarter & Faster',
    summary:
      'VYAPARRISE खास भारतीय किराना और जनरल स्टोर्स की रोजमर्रा की ज़रूरतों को ध्यान में रखकर बनाया गया है। इसमें आटा, दाल, चीनी जैसे खुले सामान का वजन डालना, पैकेट वाले सामान का बारकोड स्कैन करना, और ग्राहकों का उधार खाता (Khata) संभालना बहुत ही आसान है।',
    summaryEn:
      'VYAPARRISE is purpose-built for Indian grocery and Kirana stores. Manage loose commodities like flour, sugar, and oil by weight in grams or kilograms, scan FMCG package barcodes instantly, and manage customer credit (Udhaar) with automated WhatsApp balance reminders.',
    heroImage: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'किराना काउंटर पर तेज़ बिलिंग और स्टॉक नियंत्रण',
    heroImageCaptionEn: 'Fast checkout counter & real-time stock control',
    popularItems: ['आशीर्वाद आटा', 'फॉर्च्यून तेल', 'टाटा नमक', 'पारले-जी बिस्कुट', 'सर्फ एक्सेल', 'दाल व मसाले'],
    popularItemsEn: ['Aashirvaad Atta', 'Fortune Oil', 'Tata Salt', 'Parle-G Biscuits', 'Surf Excel', 'Pulses & Spices'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Add Items & Barcode Scanning',
        hindiTitle: 'सामान जोड़ें: बारकोड या नाम से',
        desc: 'दुकान का नया सामान जोड़ना बेहद सरल है। पैकेट का बारकोड स्कैनर से स्कैन करें या हमारे प्री-लोडेड किराना कैटलॉग से एक क्लिक में सामान सेलेक्ट करें।',
        descEn: 'Adding store inventory is effortless. Scan package barcodes with any handheld or wireless scanner, or select products in 1 click from our 1,000+ pre-loaded FMCG grocery catalog.',
        photo: 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Barcode scanning at retail counter',
        photoCaption: 'काम का तरीका: बारकोड स्कैनर से सामान 1 सेकंड में लोड होता है',
        photoCaptionEn: 'How it works: 1-second item lookup via handheld barcode scanner',
        bulletPoints: [
          'हैंडहेल्ड या कैमरा बारकोड स्कैनर से तुरंत पहचान',
          'खरीद रेट (Cost Price) और बिक्री रेट (Selling Price) सेट करें',
          'GST टैक्स दर (0%, 5%, 12%, 18%) अपने आप लागू होगी',
        ],
        bulletPointsEn: [
          'Instant recognition with handheld, camera, or desktop barcode scanners',
          'Set wholesale cost price (CP) and retail selling price (SP) in seconds',
          'Automatic GST tax classification (0%, 5%, 12%, 18%) applied to each product',
        ],
        highlight: '1 क्लिक में 1,000+ किराना प्रोडक्ट्स कैटलॉग लोड करें',
        highlightEn: 'Load 1,000+ top Indian grocery items in 1 click',
      },
      {
        number: '02',
        title: 'Step 2: Loose Items & Weighing Scale Billing (Kg / Grams)',
        hindiTitle: 'वजन वाले खुले सामान का आसान बिल (किलो / ग्राम)',
        desc: 'चीनी, आटा, दाल, तेल या चावल जैसे खुले सामान का वजन डालें (जैसे 1.250 kg या 500 ग्राम)। सॉफ्टवेयर खुद-ब-खुद सही दाम निकालेगा।',
        descEn: 'Bill loose items like flour, sugar, pulses, oil, or rice by exact weight (e.g. 1.250 kg or 500 grams). The system calculates the exact price automatically.',
        photo: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Fresh grocery scales and loose items',
        photoCaption: 'काम का तरीका: खुले सामान का ग्राम-दर-ग्राम सही हिसाब',
        photoCaptionEn: 'How it works: Gram-accurate automatic calculation for loose items',
        bulletPoints: [
          'इलेक्ट्रॉनिक वेइंग स्केल सपोर्ट या हाथ से वजन दर्ज करें',
          '100 ग्राम से 50 किलो तक सटीक पैसे का हिसाब',
          'दुकान पर भीड़ होने पर भी कैलकुलेटर छूने की ज़रूरत नहीं',
        ],
        bulletPointsEn: [
          'Direct electronic weighing scale connectivity or manual weight entry',
          'Gram-accurate pricing from 50 grams to 50 kg bulk sacks',
          'Eliminates manual calculator errors during peak rush hours',
        ],
        highlight: 'वजन डालते ही कुल रकम ऑटोमैटिक कैलकुलेट होती है',
        highlightEn: 'Total price calculated automatically upon weight entry',
      },
      {
        number: '03',
        title: 'Step 3: 3-Second Fast Billing & Dynamic UPI QR',
        hindiTitle: '3 सेकंड में पक्का बिल और UPI QR कोड',
        desc: 'ग्राहक के सामने स्क्रीन पर तुरंत डायनामिक UPI QR कोड दिखेगा। PhonePe, Google Pay, Paytm से पेमेंट लें या Cash सिलेक्ट करके थर्मल प्रिंट निकालें।',
        descEn: 'A dynamic UPI QR code appears directly on the customer screen. Customers pay with PhonePe, Google Pay, or Paytm, and you get instant thermal receipts.',
        photo: 'https://images.unsplash.com/photo-1556742111-a301076d9d18?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Contactless payment and counter billing',
        photoCaption: 'काम का तरीका: बिल बनते ही स्क्रीन पर UPI QR कोड आ जाता है',
        photoCaptionEn: 'How it works: Dynamic UPI QR code generated with every bill',
        bulletPoints: [
          '2-इंच, 3-इंच थर्मल प्रिंटर या A4 प्रिंट तुरंत तैयार',
          'कैश, UPI QR, कार्ड या उधारी में पेमेंट का आसान चुनाव',
          'राउंड-ऑफ (Round-Off) सुविधा से छुट्टा पैसों की झंझट खत्म',
        ],
        bulletPointsEn: [
          'Instant 2-inch, 3-inch thermal printing or standard A4',
          'Accept payment via Cash, UPI QR, Card, or Udhaar credit',
          'Auto round-off feature eliminates small coin change hassles at the counter',
        ],
        highlight: 'UPI पेमेंट और कैश दोनों का अलग-अलग ऑटो हिसाब',
        highlightEn: 'Automatic independent reconciliation for Cash and UPI collections',
      },
      {
        number: '04',
        title: 'Step 4: Digital Khata (Udhaar) & WhatsApp Reminders',
        hindiTitle: 'डिजिटल उधार खाता और 1-क्लिक WhatsApp तकादा',
        desc: 'अगर ग्राहक ने उधार लिया, तो उसका नाम चुनें और बैलेंस में जोड़ दें। जब चाहे ग्राहक को WhatsApp पर बकाया रकम का विनम्र रिमाइंडर भेजें।',
        descEn: 'When regular customers buy on credit, select their name to record dues in 1 tap. Send polite WhatsApp balance reminders with UPI payment links whenever needed.',
        photo: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'WhatsApp digital khata reminder on phone',
        photoCaption: 'काम का तरीका: ग्राहक के फोन पर WhatsApp बिल व पेमेंट लिंक जाता है',
        photoCaptionEn: 'How it works: Send balance statements to customer WhatsApp in 1 click',
        bulletPoints: [
          'ग्राहक का नाम, पता व फोन नंबर हमेशा सुरक्षित',
          'पूरा पिछला लेन-देन (लेजर) 1 सेकंड में देखें',
          'WhatsApp पर पेमेंट लिंक के साथ ऑटोमैटिक रिमाइंडर',
        ],
        bulletPointsEn: [
          'Customer name, phone, and complete credit history safely stored',
          'Instant WhatsApp balance statements and payment links',
          'Record partial settlements with date-stamped logs',
        ],
        highlight: 'उधारी की वसूली 40% तेज़ी से बढ़ती है',
        highlightEn: 'Collect outstanding customer credit up to 40% faster',
      },
      {
        number: '05',
        title: 'Step 5: Low-Stock Alerts & Daily Profit Report',
        hindiTitle: 'स्टॉक अलर्ट और शाम का कुल मुनाफा हिसाब',
        desc: 'दुकान में कोई भी तेल का पीपा या आटा खत्म होने से पहले लाल रंग का अलर्ट दिखेगा। शाम को दुकान बंद करते वक्त दिनभर का कुल कैश और शुद्ध मुनाफा चेक करें।',
        descEn: 'Receive red alerts before essential items like oil or flour run out. When closing the store in the evening, check your daily cash in hand, total sales, and net profit in 1 minute.',
        photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Inventory shelves and stock audit',
        photoCaption: 'काम का तरीका: दुकान का हर सामान हमेशा गिनती में रहता है',
        photoCaptionEn: 'How it works: Real-time inventory and daily net profit analytics',
        bulletPoints: [
          'सामान खत्म होने से पहले ऑटोमैटिक रीऑर्डर लिस्ट',
          'आज कितनी बिक्री हुई और कितना शुद्ध मुनाफा हुआ',
          'बिना इंटरनेट (Offline) भी बिलिंग चालू रहती है',
        ],
        bulletPointsEn: [
          'Automated reorder list before items run out of stock',
          'Daily sales summary and exact net profit calculation',
          '100% offline billing support if internet drops temporarily',
        ],
        highlight: 'शाम को 1 मिनट में पूरे दिन का नफा-नुकसान सामने',
        highlightEn: 'Daily profit & loss calculation in 1 minute every evening',
      },
    ],
    keyBenefits: [
      {
        icon: ScanLine,
        title: 'तेज़ बारकोड बिलिंग',
        titleEn: 'Fast Barcode Billing',
        detail: 'भीड़ के समय भी लाइन नहीं लगेगी, 3 सेकंड में पर्ची निकलेगी',
        detailEn: 'Zero queues even during peak hours; prints invoices in 3 seconds',
      },
      {
        icon: Scale,
        title: 'वजन वाले खुले सामान',
        titleEn: 'Loose Items & Weighing',
        detail: 'दाल, चावल, चीनी का ग्राम-वाइज ऑटोमैटिक कैलकुलेशन',
        detailEn: 'Gram-accurate pricing for flour, sugar, pulses, and oils',
      },
      {
        icon: MessageSquare,
        title: 'WhatsApp उधार खाता',
        titleEn: 'WhatsApp Udhaar Khata',
        detail: 'ग्राहकों को डिजिटल रसीद और बकाया पैसों का विनम्र तकादा',
        detailEn: 'Send digital receipts and polite payment reminders with UPI QR',
      },
      {
        icon: TrendingUp,
        title: 'दैनिक मुनाफा रिपोर्ट',
        titleEn: 'Daily Net Profit Report',
        detail: 'दिनभर का नकद गल्ला और बैंक खाता एक जगह मेल खाएगा',
        detailEn: 'Daily cash drawer tally and bank settlement in one place',
      },
    ],
  },

  supermarket: {
    id: 'supermarket',
    title: 'Retail & Supermarkets',
    hindiTitle: 'सुपरमार्केट और रीटेल मार्ट',
    badge: 'Multi-Counter Ready',
    badgeEn: 'Multi-Counter Ready',
    icon: ShoppingCart,
    desc: 'मल्टीपल बिलिंग काउंटर, कैशियर पिन लॉगिन, बारकोड प्रिंटिंग और कैटेगरी-वाइज स्टॉक',
    descEn: 'Multi-counter billing, cashier PIN logins, custom barcode labels, and category stock',
    tagline: 'बड़े सुपरमार्ट जैसी आधुनिक बिलिंग व्यवस्था अब आपकी दुकान में',
    taglineEn: 'Modern Multi-Counter Supermarket POS & Inventory Right Inside Your Store',
    summary:
      'सुपरमार्केट में एक साथ कई काउंटर पर बिलिंग होती है और हज़ारों प्रोडक्ट्स की कैटेगरी होती है। VYAPARRISE से कैशियर सिर्फ बिलिंग करेगा और दुकान का मालिक अपने मोबाइल पर लाइव बिक्री देख सकेगा।',
    summaryEn:
      'Supermarkets require fast multi-counter billing and organized tracking for thousands of items. With VYAPARRISE, cashiers focus strictly on billing while store owners monitor live sales remotely from their phone.',
    heroImage: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'सुपरमार्ट काउंटर पर मल्टी-कैशियर बिलिंग व स्टॉक ट्रैकिंग',
    heroImageCaptionEn: 'Multi-cashier billing and real-time category stock management',
    popularItems: ['FMCG Grocery', 'Personal Care', 'Dairy & Drinks', 'Household Staples', 'Snacks & Bakery'],
    popularItemsEn: ['FMCG Grocery', 'Personal Care', 'Dairy & Drinks', 'Household Staples', 'Snacks & Bakery'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Multi-Counter Setup with Cashier PIN',
        hindiTitle: 'कैशियर पिन और अलग-अलग काउंटर सेटअप',
        desc: 'हर बिलिंग काउंटर के कैशियर को अलग 4-अंकों का पिन दें। कैशियर सिर्फ बिल बना पाएगा, मालिक का मुनाफा या संवेदनशील डेटा नहीं देख पाएगा।',
        descEn: 'Assign unique 4-digit PINs to each cashier counter. Cashiers can only generate bills and accept payments; your profit margins and sensitive store reports remain confidential.',
        photo: 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'POS counter terminal with PIN',
        photoCaption: 'काम का तरीका: स्टाफ के लिए सुरक्षित रोल-बेस्ड बिलिंग स्क्रीन',
        photoCaptionEn: 'How it works: Secure role-based POS billing terminal for store staff',
        bulletPoints: ['स्टाफ की अलग-अलग शिफ्ट और कैश गल्ले का हिसाब', 'चोरी या हेराफेरी से 100% सुरक्षा', 'मालिक को रिमोट मोबाइल से लाइव निगरानी'],
        bulletPointsEn: ['Separate staff shifts and individual cash drawer reconciliation', '100% protection against counter leakage and shrinkage', 'Remote real-time owner monitoring from smartphone'],
        highlight: 'कैशियर का गल्ला अलग, मालिक का कंट्रोल अलग',
        highlightEn: 'Individual cashier registers with centralized owner control',
      },
      {
        number: '02',
        title: 'Step 2: Custom Barcode Label Printing',
        hindiTitle: 'अपने खुद के बारकोड स्टिकर प्रिंट करें',
        desc: 'जिन सामानों पर बारकोड नहीं है (जैसे नमकीन, ड्राई फ्रूट्स, कपड़े), उनके लिए थर्मल बारकोड स्टिकर एक क्लिक में प्रिंट करें और पैकेट पर चिपकाएं।',
        descEn: 'For unbranded items (like dry fruits, snacks, local goods), generate and print custom thermal barcode stickers in 1 click to scan at checkout.',
        photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Barcode label printing sheet',
        photoCaption: 'काम का तरीका: बिना बारकोड वाले सामान का अपना लेबल बनाएं',
        photoCaptionEn: 'How it works: Create custom barcode labels for unbranded items',
        bulletPoints: ['थर्मल स्टिकर प्रिंटर सपोर्ट', 'SKU, एक्सपायरी व एमआरपी ऑटो प्रिंट', 'काउंटर पर 1 सेकंड में स्कैनिंग'],
        bulletPointsEn: ['Compatible with all thermal barcode sticker printers', 'Auto-prints item name, SKU, expiry date, and MRP', 'Instant 1-second scanning at the checkout counter'],
        highlight: 'दुकान का हर सामान बारकोड युक्त और प्रोफेशनल',
        highlightEn: 'Make every single store item barcode-ready and professional',
      },
      {
        number: '03',
        title: 'Step 3: Fast Thermal Receipt & Promotional Offers',
        hindiTitle: 'सुपरफास्ट थर्मल रसीद और डिस्काउंट ऑफर्स',
        desc: 'फेस्टिवल ऑफर, Buy 1 Get 1, या 10% छूट आसानी से लागू करें। ग्राहक को सुपरमार्केट जैसी सुंदर थर्मल रसीद मिलती है।',
        descEn: 'Apply festive discounts, Buy 1 Get 1 offers, or flat 10% discounts effortlessly. Customers receive sleek branded thermal receipts.',
        photo: 'https://images.unsplash.com/photo-1556742111-a301076d9d18?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Thermal receipt printing checkout',
        photoCaption: 'काम का तरीका: ब्रांडेड लोगो और जीएसटी डिटेल्स के साथ प्रिंट',
        photoCaptionEn: 'How it works: Professional receipts with store branding and GST breakdown',
        bulletPoints: ['फ्लैट या प्रतिशत छूट की सुविधा', 'दुकान का लोगो व नियम-शर्तें रसीद पर', 'व्हाट्सएप डिजिटल बिल डिलीवरी'],
        bulletPointsEn: ['Flat or percentage discounts applied with a single click', 'Store logo, return policy, and GST details on receipt', 'Direct digital receipt delivery via WhatsApp'],
        highlight: 'ग्राहकों का भरोसा बढ़ाने वाली आधुनिक पक्की पर्ची',
        highlightEn: 'High-speed professional receipt printing that builds customer trust',
      },
    ],
    keyBenefits: [
      { icon: Users, title: 'कैशियर स्टाफ रोल्स', titleEn: 'Cashier Staff PINs', detail: 'मालिक का डेटा सेफ, कैशियर का काम केवल बिलिंग', detailEn: 'Owner data secured; cashier access restricted strictly to billing' },
      { icon: ScanLine, title: 'बारकोड स्टिकर', titleEn: 'Barcode Stickers', detail: 'अपने खुद के स्टिकर बनाएं और पैकेट पर चिपकाएं', detailEn: 'Generate and print custom barcode labels for all items' },
      { icon: Boxes, title: 'हज़ारों SKUs मैनेजमेंट', titleEn: 'Category Inventory', detail: 'आसानी से कैटेगरी अनुसार सामान ढूंढें और बेचें', detailEn: 'Organize, search, and manage thousands of products by category' },
      { icon: TrendingUp, title: 'लाइव सेल्स ट्रैकिंग', titleEn: 'Live Sales Dashboard', detail: 'घर बैठे मोबाइल पर देखें किस काउंटर पर कितनी बिक्री हुई', detailEn: 'View real-time sales and revenue per counter from anywhere' },
    ],
  },

  wholesale: {
    id: 'wholesale',
    title: 'Wholesalers & Distributors',
    hindiTitle: 'होलसेल व्यापारी और डिस्ट्रीब्यूटर',
    badge: 'B2B & Party Ledger',
    badgeEn: 'B2B & Party Ledger',
    icon: Building2,
    desc: 'पार्टी लेजर, थोक रेट, बल्क डिस्काउंट, ई-वे बिल और क्रेडिट लिमिट',
    descEn: 'Party ledgers, wholesale bulk pricing, tax invoices, and credit limits',
    tagline: 'थोक व्यापार का बड़ा हिसाब-किताब, पार्टियों का लेजर और GST टैक्स इनवॉइस',
    taglineEn: 'Streamline High-Volume B2B Wholesale, Party Ledgers & Compliant GST Invoices',
    summary:
      'थोक व्यापारियों के लिए हर पार्टी का अलग रेट, बल्क कार्टन/पेटी की पैकिंग, और लंबा उधारी चक्र मैनेज करना आसान बनाता है VYAPARRISE।',
    summaryEn:
      'VYAPARRISE simplifies complex wholesale operations: manage customized rates per party, convert cartons to units seamlessly, and track lengthy credit cycles with automated ledgers.',
    heroImage: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'थोक गोदाम व डिस्ट्रीब्यूशन इन्वेंटरी प्रबंधन',
    heroImageCaptionEn: 'Wholesale warehouse and bulk distribution inventory',
    popularItems: ['FMCG Cartons', 'Bags & Peti', 'Grain Sacks', 'Building Materials', 'Industrial Goods'],
    popularItemsEn: ['FMCG Cartons', 'Bags & Peti', 'Grain Sacks', 'Building Materials', 'Industrial Goods'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Party-Wise Custom Pricing & Bulk Packs',
        hindiTitle: 'पार्टी अनुसार अलग-अलग थोक रेट सेट करें',
        desc: 'बड़े खरीदारों के लिए स्पेशल रेट और छोटे रिटेलर्स के लिए अलग रेट। सिस्टम पार्टी चुनते ही उनका पुराना तय रेट खुद उठा लेगा।',
        descEn: 'Set customized negotiated rates for major dealers and retailers. The system automatically remembers and applies each party’s past rate.',
        photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Wholesale warehouse boxes',
        photoCaption: 'काम का तरीका: कार्टन, बोरी या पेटी में थोक बिलिंग',
        photoCaptionEn: 'How it works: Bulk invoicing in cartons, boxes, or sacks',
        bulletPoints: ['पार्टी अनुसार डिस्काउंट व क्रेडिट लिमिट', 'बल्क यूनिट (Carton, Box, Sacks) कन्वर्जन', 'मिनिमम आर्डर क्वांटिटी (MOQ) नियम'],
        bulletPointsEn: ['Party-specific volume discounts and credit limits', 'Automatic bulk unit packaging conversions (Carton to Pcs)', 'Minimum Order Quantity (MOQ) rules and pricing tiers'],
        highlight: 'याद रखने की ज़रूरत नहीं, पार्टी का रेट सिस्टम याद रखेगा',
        highlightEn: 'Zero memory work: party-specific pricing loads automatically',
      },
      {
        number: '02',
        title: 'Step 2: Formal GST Tax Invoice & E-Way Bill',
        hindiTitle: 'पक्का B2B जीएसटी इनवॉइस व पार्टी स्टेटमेंट',
        desc: 'HSN कोड, CGST, SGST, IGST और गाड़ी नंबर के साथ कानूनी रूप से मान्य B2B टैक्स इनवॉइस बनाएं और पार्टी को तुरंत ईमेल/व्हाट्सएप करें।',
        descEn: 'Create legally compliant B2B tax invoices with HSN codes, multi-tax splits (CGST/SGST/IGST), and vehicle numbers. Share via WhatsApp or email instantly.',
        photo: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'GST Invoice report and tax filing',
        photoCaption: 'काम का तरीका: सरकारी नियमों के अनुकूल पक्का B2B बिल',
        photoCaptionEn: 'How it works: Fully compliant B2B GST tax invoice generation',
        bulletPoints: ['GSTR-1 और GSTR-3B रिपोर्ट रेडी', 'पार्टी का GSTIN डालते ही कंपनी का नाम व पता ऑटो-फिल', 'डिजिटल सिग्नेचर और बैंक डिटेल्स के साथ बिल'],
        bulletPointsEn: ['Ready for GSTR-1 and GSTR-3B filing', 'Auto-fetches company name and address upon entering GSTIN', 'Print with bank account details, QR code, and authorized signatures'],
        highlight: 'सीए (CA) को भेजने के लिए 1-क्लिक एक्सेल/JSON एक्सपोर्ट',
        highlightEn: '1-click Excel/JSON export ready for your accountant or CA',
      },
      {
        number: '03',
        title: 'Step 3: Complete Party Ledger & Payment Recovery',
        hindiTitle: 'पार्टी खाता लेजर और किश्तों का हिसाब',
        desc: 'पार्टी ने कब माल लिया, कब चेक दिया, कब NEFT किया—पूरी खाता बही (Statement) प्रिंट करें या पीडीएफ शेयर करें।',
        descEn: 'Track when orders were dispatched, checks deposited, or NEFT transfers received. Generate full party statements with 1 click.',
        photo: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Party ledger summary on tablet',
        photoCaption: 'काम का तरीका: पार्टी को उनका पूरा खाता लेजर भेजें',
        photoCaptionEn: 'How it works: Share transparent party statement PDFs in 1 tap',
        bulletPoints: ['पार्टी वाइज क्रेडिट डेज (उधार की मियाद) ट्रैकिंग', 'पेंडिंग चेक और बैंक ट्रांसफर एंट्री', 'पार्टी वाइज आउटस्टैंडिंग रिपोर्ट'],
        bulletPointsEn: ['Track credit days and due dates per wholesale party', 'Log pending checks, bank transfers, and partial payments', 'Comprehensive outstanding aging reports'],
        highlight: 'हर पार्टी का पाई-पाई का हिसाब स्पष्ट और पारदर्शी',
        highlightEn: 'Crystal-clear transparent accounting for every distributor partner',
      },
    ],
    keyBenefits: [
      { icon: Building2, title: 'B2B टैक्स इनवॉइस', titleEn: 'B2B Tax Invoicing', detail: 'जीएसटी नंबर डालते ही पार्टी की पूरी जानकारी ऑटो लोड', detailEn: 'Auto-fetches business address upon entering GSTIN' },
      { icon: Scale, title: 'बल्क यूनिट पैकिंग', titleEn: 'Bulk Packaging Units', detail: 'पीस, पैकेट, पेटी और बोरी का सटीक कन्वर्जन', detailEn: 'Effortless conversion between cartons, boxes, and pieces' },
      { icon: Receipt, title: 'पार्टी लेजर स्टेटमेंट', titleEn: 'Party Ledgers', detail: 'पूरा हिसाब 1 सेकंड में पीडीएफ बनाकर पार्टी को भेजें', detailEn: 'Export comprehensive PDF account statements in 1 second' },
      { icon: TrendingUp, title: 'क्रेडिट लिमिट कंट्रोल', titleEn: 'Credit Limits', detail: 'उधारी की सीमा पार होते ही नया बिल बनाने पर वार्निंग', detailEn: 'Automated warnings when client credit limits are exceeded' },
    ],
  },

  manufacturing: {
    id: 'manufacturing',
    title: 'Manufacturers',
    hindiTitle: 'मैन्युफैक्चरिंग और उत्पादन इकाइयां',
    badge: 'Raw Material to Finished Goods',
    badgeEn: 'Raw Material to Finished Goods',
    icon: Factory,
    desc: 'कच्चा माल खरीद, उत्पादन बैच, तैयार माल की इनवॉइसिंग और सप्लायर लेजर',
    descEn: 'Raw material inward, bill of materials, production batch tracking, and commercial tax invoices',
    tagline: 'कच्चे माल से लेकर तैयार उत्पाद तक हर कदम का सटीक लेखा-जोखा',
    taglineEn: 'Precision Accounting from Raw Material Inward to Dispatching Finished Goods',
    summary:
      'अगर आप माल बनाकर बेचते हैं, तो कच्चे माल (Raw Materials) की खरीद, स्टॉक में खपत, और तैयार सामान की B2B बिक्री का पूरा रिकॉर्ड रखें।',
    summaryEn:
      'If you manufacture products, effortlessly track raw material consumption, vendor purchase bills with GST Input Tax Credit (ITC), and issue formal dispatch challans or B2B tax invoices.',
    heroImage: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'उत्पादन वर्कशॉप में रॉ मटेरियल और फिनिश्ड गुड्स का हिसाब',
    heroImageCaptionEn: 'Raw material inventory and finished batch production tracking',
    popularItems: ['Raw Materials', 'Packaging Material', 'Finished Products', 'Spare Parts', 'Factory Batches'],
    popularItemsEn: ['Raw Materials', 'Packaging Material', 'Finished Products', 'Spare Parts', 'Factory Batches'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Raw Material Inward Purchase',
        hindiTitle: 'कच्चे माल की खरीद व सप्लायर इनवर्ड',
        desc: 'सप्लायर से आया कच्चा माल दर्ज करें। जीएसटी इनपुट टैक्स क्रेडिट (ITC) का हिसाब अपने आप जुड़ेगा।',
        descEn: 'Log raw material received from suppliers with GST bills. The system automatically reconciles supplier invoices and calculates Input Tax Credit (ITC).',
        photo: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Industrial manufacturing components',
        photoCaption: 'काम का तरीका: कच्चे माल की आवक व सप्लायर बिलिंग',
        photoCaptionEn: 'How it works: Supplier purchase inward and raw material stock audit',
        bulletPoints: ['सप्लायर जीएसटी बिल का मिलान', 'कच्चे माल का स्टॉक अपडेट', 'आईटीसी (ITC) टैक्स बेनिफिट रिकॉर्ड'],
        bulletPointsEn: ['Match supplier GST bills and purchase orders', 'Real-time stock deduction on factory consumption', 'Automatic ITC tax ledger updates for your CA'],
        highlight: 'फैक्ट्री का कच्चा माल कभी बेवजह खत्म नहीं होगा',
        highlightEn: 'Never halt factory production due to unexpected raw material shortages',
      },
      {
        number: '02',
        title: 'Step 2: Finished Goods Billing',
        hindiTitle: 'तैयार माल का पक्का इनवॉइस व डिलीवरी चालान',
        desc: 'उत्पादन पूरा होने पर तैयार माल का डिलीवरी चालान या B2B टैक्स इनवॉइस बनाएं और डिस्पैच ट्रैक करें।',
        descEn: 'Upon completing production batches, generate delivery challans or official B2B tax invoices with batch numbers, manufacturing dates, and vehicle numbers.',
        photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Finished goods dispatch tracking',
        photoCaption: 'काम का तरीका: डिलीवरी चालान व कमर्शियल इनवॉइस',
        photoCaptionEn: 'How it works: Delivery challan conversion to commercial invoice with dispatch tracking',
        bulletPoints: ['डिलीवरी चालान से तुरंत इनवॉइस में बदलना', 'बैच नंबर व निर्माण तारीख की ट्रैकिंग', 'ट्रांसपोर्ट डिटेल्स और ई-वे बिल रेडी'],
        bulletPointsEn: ['Convert dispatch challans into finalized GST invoices with 1 click', 'Batch number, lot tracking, and manufacturing expiry dates', 'Transport details, vehicle number, and E-Way bill generation'],
        highlight: 'प्रोफेशनल टैक्स इनवॉइस सीधे खरीदार को ईमेल व व्हाट्सएप',
        highlightEn: 'Send official B2B tax invoices instantly via WhatsApp and email',
      },
    ],
    keyBenefits: [
      { icon: Factory, title: 'रॉ मटेरियल ट्रैकिंग', titleEn: 'Raw Material Tracking', detail: 'कच्चे माल की बर्बादी रोके और सही लागत निकाले', detailEn: 'Eliminate production wastage and calculate accurate unit manufacturing costs' },
      { icon: Receipt, title: 'डिलीवरी चालान', titleEn: 'Delivery Challans', detail: 'माल रवाना करते समय चालान और पेमेंट पर बिल', detailEn: 'Issue transport delivery challans with payment settlement upon delivery' },
      { icon: ShieldCheck, title: 'GST ऑडिट रेडी', titleEn: 'GST Audit Ready', detail: 'सप्लायर और खरीदार दोनों का इनपुट-आउटपुट टैक्स मेल', detailEn: 'Match Input Tax Credit (ITC) with supplier invoices effortlessly' },
      { icon: Boxes, title: 'बैच नंबर रिकॉर्ड', titleEn: 'Batch & Lot Records', detail: 'किस तारीख को कौन सा लॉट बना, पूरी कुंडली सुरक्षित', detailEn: 'Track production date, lot number, and inspector details for every batch' },
    ],
  },

  electronics: {
    id: 'electronics',
    title: 'Electronics & Mobiles',
    hindiTitle: 'इलेक्ट्रॉनिक्स और मोबाइल शॉप',
    badge: 'IMEI & Serial Tracking',
    badgeEn: 'IMEI & Serial Tracking',
    icon: Smartphone,
    desc: 'IMEI नंबर, सीरियल नंबर, वारंटी रसीद, एक्सेसरीज स्टॉक और रिपेयरिंग जॉब कार्ड',
    descEn: 'IMEI scanning, serial numbers, warranty receipts, accessory inventory, and repair job cards',
    tagline: 'मोबाइल और गैजेट्स का IMEI वारंटी बिल बनाएं और रिपेयरिंग का काम आसान करें',
    taglineEn: 'Print Barcode & 15-Digit IMEI Warranty Invoices with Service Repair Job Cards',
    summary:
      'मोबाइल और इलेक्ट्रॉनिक्स दुकानों में सबसे ज़रूरी होता है हर हैंडसेट का IMEI और सीरियल नंबर बिल पर प्रिंट करना ताकि वारंटी क्लेम में कोई परेशानी न आए।',
    summaryEn:
      'For mobile and electronics shops, printing the unique 15-digit IMEI or serial number on bills is essential for brand warranty verification and repair history lookup.',
    heroImage: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'मोबाइल व गैजेट्स काउंटर पर IMEI स्कैनिंग और वारंटी रसीद',
    heroImageCaptionEn: 'Fast IMEI scanning and professional electronics warranty receipts',
    popularItems: ['Smartphones', 'TWS Earbuds', 'Chargers & Cables', 'Tempered Glass', 'Smart Watches', 'LED TVs'],
    popularItemsEn: ['Smartphones', 'TWS Earbuds', 'Chargers & Cables', 'Tempered Glass', 'Smart Watches', 'LED TVs'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Scan Barcode + IMEI Number',
        hindiTitle: 'बारकोड के साथ IMEI नंबर स्कैन करें',
        desc: 'बिल बनाते समय मोबाइल के डिब्बे से बारकोड स्कैन करें और साथ ही 15-अंकों का IMEI नंबर स्कैन करें।',
        descEn: 'Scan the product barcode and the unique 15-digit IMEI / serial number from the handset box at checkout. The numbers automatically print on the tax invoice.',
        photo: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Scanning smartphone box barcode and IMEI',
        photoCaption: 'काम का तरीका: बिल पर अपने आप छप जाता है 15 अंकों का IMEI',
        photoCaptionEn: 'How it works: Automatic 15-digit IMEI print on customer receipts',
        bulletPoints: ['बिल पर स्पष्ट IMEI व सीरियल नंबर प्रिंट', 'वारंटी अवधि (जैसे 1 वर्ष) ऑटो-प्रिंट', 'वारंटी क्लेम के समय ग्राहक का पुराना रिकॉर्ड तुरंत खोजें'],
        bulletPointsEn: ['Crystal-clear IMEI and serial numbers printed on invoice', 'Auto-prints warranty terms (e.g., 1 Year Brand Warranty)', 'Instant customer purchase retrieval during warranty claims'],
        highlight: 'वारंटी और सर्विस सेंटर में ग्राहक को कभी परेशानी नहीं होगी',
        highlightEn: 'Zero hassle for your customers at authorized brand service centers',
      },
      {
        number: '02',
        title: 'Step 2: Mobile Repairing & Service Job Slip',
        hindiTitle: 'मोबाइल रिपेयरिंग और सर्विस स्लिप बनाएं',
        desc: 'अगर ग्राहक स्क्रीन बदलने या फोन सही कराने आया है, तो जॉब कार्ड बनाएं: क्या समस्या है, कितना अनुमानित खर्च है और ग्राहक को टोकन रसीद दें।',
        descEn: 'When customers bring damaged screens or malfunctioning devices, generate a service job card with problem description, estimated cost, and customer claim token.',
        photo: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Mobile repair technician workbench',
        photoCaption: 'काम का तरीका: रिपेयर टोकन बनाएं और फोन ठीक होने पर व्हाट्सएप करें',
        photoCaptionEn: 'How it works: Generate repair tokens and send WhatsApp status updates',
        bulletPoints: ['पार्ट्स और लेबर चार्ज का अलग-अलग हिसाब', 'फोन ठीक होते ही WhatsApp पर रेडी अलर्ट', 'पुराने रिपेयर किए गए फोन का पूरा रिकॉर्ड'],
        bulletPointsEn: ['Separate billing for replacement parts and mechanic labor charges', 'Automated WhatsApp alerts when repair is completed and ready for pickup', 'Full historical record of serviced phones and replacement parts'],
        highlight: 'रिपेयरिंग के काम में ग्राहकों का भरोसा 100% मजबूत',
        highlightEn: 'Build 100% customer trust with transparent repair job management',
      },
    ],
    keyBenefits: [
      { icon: Smartphone, title: 'IMEI ट्रैकिंग', titleEn: 'IMEI & Serial Tracking', detail: 'हर फोन का अलग पहचान नंबर बिल और डेटाबेस में सुरक्षित', detailEn: 'Every handset has its unique identity saved on invoices and in the cloud' },
      { icon: ShieldCheck, title: 'वारंटी स्लिप', titleEn: 'Official Warranty Slip', detail: 'ब्रांड और सर्विस सेंटर द्वारा मान्य पक्की पर्ची', detailEn: 'Fully compliant receipts recognized by all brand service centers' },
      { icon: Wrench, title: 'रिपेयरिंग जॉब कार्ड', titleEn: 'Repair Job Cards', detail: 'टोकन सिस्टम से फोन जमा करें और ठीक होने पर डिलीवर', detailEn: 'Issue intake tokens and send pickup notifications when devices are ready' },
      { icon: Boxes, title: 'एक्सेसरीज स्टॉक', titleEn: 'Accessories Inventory', detail: 'कवर, ग्लास, चार्जर का छोटा-बड़ा हर सामान गिनती में', detailEn: 'Real-time stock tracking for covers, cables, chargers, and tempered glass' },
    ],
  },

  clothing: {
    id: 'clothing',
    title: 'Clothing & Garments',
    hindiTitle: 'कपड़ा और गारमेंट्स स्टोर',
    badge: 'Size, Color & Fit Matrix',
    badgeEn: 'Size, Color & Fit Matrix',
    icon: Shirt,
    desc: 'साइज़ (S, M, L, XL), रंग, वैरियंट, बारकोड टैग, डिस्काउंट कूपन और एक्सचेंज पॉलिसी',
    descEn: 'Sizes (S, M, L, XL), colors, barcode tags, discount schemes, and easy exchanges',
    tagline: 'फैशन और रेडीमेड कपड़ों की दुकान का साइज़-रंग अनुसार आसान हिसाब',
    taglineEn: 'Effortless Size-Color Matrix Inventory & Quick Exchanges for Fashion Boutiques',
    summary:
      'कपड़ों की दुकान में एक ही शर्ट कई साइज़ और रंगों में आती है। VYAPARRISE में वैरियंट बारकोड, डिस्काउंट ऑफर्स (Buy 2 Get 1) और रिटर्न/एक्सचेंज मैनेज करना चुटकियों का काम है।',
    summaryEn:
      'Apparel retail involves identical shirts across multiple sizes and colors. VYAPARRISE makes it seamless to print barcode price tags, apply Buy 2 Get 1 offers, and handle size exchanges without friction.',
    heroImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'गारमेंट्स शोरूम में साइज़ व वैरियंट अनुसार स्टॉक मैनेजमेंट',
    heroImageCaptionEn: 'Apparel showroom inventory sorted by size, color, and fit matrix',
    popularItems: ['Cotton Shirts', 'Denim Jeans', 'Sarees & Suits', 'Kids Wear', 'T-Shirts', 'Winter Wear'],
    popularItemsEn: ['Cotton Shirts', 'Denim Jeans', 'Sarees & Suits', 'Kids Wear', 'T-Shirts', 'Winter Wear'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Size & Color Variants Management',
        hindiTitle: 'साइज़, कलर और फैब्रिक वैरियंट जोड़ें',
        desc: 'एक ही प्रोडक्ट के अंदर साइज़ (S, M, L, XL, XXL) और रंग (Navy, Black, Red) जोड़ें। कौन सा साइज़ खत्म हो रहा है, तुरंत पता चलेगा।',
        descEn: 'Add sizes (S, M, L, XL, XXL) and color variants (Navy, Black, Red) under a single product master. Immediately see which size is running low.',
        photo: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Clothing rack with sizes and colors',
        photoCaption: 'काम का तरीका: किस साइज़ की कितनी शर्ट्स बची हैं, एक नज़र में देखें',
        photoCaptionEn: 'How it works: View available stock per size at a glance without digging through the storeroom',
        bulletPoints: ['हैंगिंग बारकोड टैग प्रिंटिंग', 'साइज़-वाइज बिक्री और मुनाफे की रिपोर्ट', 'डेड स्टॉक (जो साइज़ नहीं बिक रहा) की पहचान'],
        bulletPointsEn: ['Print custom hanging barcode tags for garments', 'Size-wise sales velocity and profitability reports', 'Identify dead stock (slow-moving sizes) for targeted clearance discounts'],
        highlight: 'ग्राहक को बिना गोदाम छाने बताएं कि उसका साइज़ उपलब्ध है या नहीं',
        highlightEn: 'Tell customers instantly whether their size is in stock without checking the storeroom',
      },
      {
        number: '02',
        title: 'Step 2: Easy Exchange & Return Handling',
        hindiTitle: 'आसान एक्सचेंज और रिटर्न वाउचर',
        desc: 'कपड़ों में साइज़ न आने पर ग्राहक बदलने आते हैं। पुराना बिल नंबर डालें, सामान वापस लें और नया सामान जोड़कर तुरंत अंतर राशि का बिल निकालें।',
        descEn: 'When customers come back to exchange a size, enter the invoice number, accept the returned piece, add the new item, and generate the adjusted bill in seconds.',
        photo: 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Store customer returns and exchange counter',
        photoCaption: 'काम का तरीका: 1 क्लिक में एक्सचेंज रसीद और स्टॉक रिस्टोर',
        photoCaptionEn: 'How it works: 1-click exchange receipts and instant stock restoration',
        bulletPoints: ['क्रेडिट नोट (Credit Note) जारी करने की सुविधा', 'स्टॉक में बदला हुआ कपड़ा तुरंत वापस जुड़ेगा', 'कोई भी हिसाब छूटेगा नहीं'],
        bulletPointsEn: ['Issue store Credit Notes with unique voucher codes', 'Returned items are automatically replenished into active inventory', 'Flawless accounting without manual register errors'],
        highlight: 'ग्राहकों को मिले बिना किसी बहस के शानदार एक्सचेंज अनुभव',
        highlightEn: 'Deliver a delightful, friction-free exchange experience that keeps shoppers loyal',
      },
    ],
    keyBenefits: [
      { icon: Shirt, title: 'वैरियंट ग्रिड', titleEn: 'Variant Grid Matrix', detail: 'साइज़, रंग और पैटर्न के हिसाब से अलग-अलग स्टॉक', detailEn: 'Separate stock tracking across sizes, colors, and fabric styles' },
      { icon: ScanLine, title: 'कपड़ों का बारकोड टैग', titleEn: 'Apparel Barcode Tags', detail: 'कपड़े के लेबल पर चिपकाने वाला प्राइस टैग प्रिंट करें', detailEn: 'Print elegant hanging price tags and stickers for clothing racks' },
      { icon: Sparkles, title: 'फेस्टिवल ऑफर्स', titleEn: 'Festive Promotions', detail: 'बाय 2 गेट 1 या फ्लैट 20% ऑफ स्कीम आसानी से लगाएं', detailEn: 'Configure Buy 2 Get 1 or flat 20% off festival schemes with 1 click' },
      { icon: Receipt, title: 'एक्सचेंज रसीद', titleEn: 'Quick Exchange Slip', detail: 'कपड़ा बदलने पर ऑटोमैटिक एडजस्टमेंट बिल', detailEn: 'Automated price adjustment and inventory reconciliation on returns' },
    ],
  },

  jewellery: {
    id: 'jewellery',
    title: 'Jewellery Businesses',
    hindiTitle: 'ज्वेलरी और सर्राफा व्यापार',
    badge: 'Gold, Silver & Hallmark',
    badgeEn: 'Gold, Silver & Hallmark',
    icon: Sparkle,
    desc: 'ग्राम व मिलीग्राम वज़न, 22K/24K शुद्धता, मेकिंग चार्ज, वेस्टेज और GST इनवॉइस',
    descEn: 'Gram & milligram precision, 22K/24K daily rates, making charges, and old gold exchange',
    tagline: 'सोने-चांदी के गहनों का शुद्ध वज़न, मेकिंग चार्ज और पक्का सर्राफा बिल',
    taglineEn: 'Transparent Gold & Silver Billing with Milligram Accuracy, Making Charges & Hallmarking',
    summary:
      'ज्वेलरी कारोबार में सोने का भाव रोज़ बदलता है और वजन मिलीग्राम तक नापा जाता है। VYAPARRISE में शुद्ध धातु का वज़न, मेकिंग चार्ज, हॉलमार्क और जीएसटी बिल एकदम पारदर्शी बनता है।',
    summaryEn:
      'Jewellery retail demands daily fluctuating metal rates and precision down to the milligram. VYAPARRISE automatically calculates gross weight, net weight, stone deduction, making charges, and 3% jewellery GST.',
    heroImage: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'ज्वेलरी शोरूम में शुद्धता, मेकिंग चार्ज और हॉलमार्क बिलिंग',
    heroImageCaptionEn: 'Precious metal jewellery billing with hallmarking and making charges',
    popularItems: ['Gold Ornaments 22K', 'Silver Utensils', 'Diamond Rings', 'Coins 24K', 'Bridal Jewellery'],
    popularItemsEn: ['Gold Ornaments 22K', 'Silver Utensils', 'Diamond Rings', 'Coins 24K', 'Bridal Jewellery'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Daily Metal Rate & Purity Setting',
        hindiTitle: 'आज का सोना-चांदी भाव और शुद्धता सेट करें',
        desc: 'रोज़ सुबह 22 कैरेट, 24 कैरेट और चांदी का बाज़ार भाव दर्ज करें। बिल बनाते वक्त वही भाव अपने आप लागू होगा।',
        descEn: 'Set the daily morning market rates for 22K, 24K gold, and silver. When generating a bill, the current rate applies automatically with milligram-level precision.',
        photo: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Jewellery gold ornaments on velvet tray',
        photoCaption: 'काम का तरीका: दिन के ताज़ा भाव पर मिलीग्राम सटीक गणना',
        photoCaptionEn: 'How it works: Live morning metal rates with milligram-accurate pricing',
        bulletPoints: ['ग्रॉस वेट (Gross Weight) और नेट वेट (Net Weight)', 'पत्थर या मोती का वजन घटाने की सुविधा', 'हॉलमार्क HUID नंबर बिल पर दर्ज'],
        bulletPointsEn: ['Gross weight, stone weight deduction, and pure net weight breakdown', 'HUID hallmarking number stamped directly onto the bill', 'Transparent weight calculations visible to the customer'],
        highlight: 'ग्राहक के सामने स्पष्ट वज़न और पारदर्शी हिसाब',
        highlightEn: 'Build customer trust with complete transparency in gold weight and purity',
      },
      {
        number: '02',
        title: 'Step 2: Making Charges & Old Gold Exchange',
        hindiTitle: 'मेकिंग चार्ज और पुराना सोना एक्सचेंज',
        desc: 'मेकिंग चार्ज प्रति ग्राम या प्रतिशत में लगाएं। ग्राहक अगर पुराना सोना देकर नया ले रहा है, तो पुराने सोने का वजन व भाव काटकर नेट बिल बनाएं।',
        descEn: 'Apply making charges per gram or as a percentage. When a customer exchanges old gold, enter the weight and purity to deduct the trade-in value from the net total.',
        photo: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Jewellery bill invoice and old gold exchange',
        photoCaption: 'काम का तरीका: पुराना सोना घटाकर नया गहना देने का पक्का बिल',
        photoCaptionEn: 'How it works: Deduct old gold exchange value and print finalized tax invoice',
        bulletPoints: ['3% ज्वैलरी GST की सही गणना', 'पुराने सोने की कटौती की अलग से रसीद', 'व्हाट्सएप पर सुंदर डिजिटल एस्टिमेट'],
        bulletPointsEn: ['Accurate 3% jewellery GST calculation (CGST 1.5% + SGST 1.5%)', 'Dedicated itemized receipt for old gold trade-in', 'Send digital estimates and purchase receipts via WhatsApp'],
        highlight: 'ग्राहकों का अटूट विश्वास जीतने वाला पक्का कम्प्यूटरीकृत बिल',
        highlightEn: 'Computerized formal invoices that establish long-term customer confidence',
      },
    ],
    keyBenefits: [
      { icon: Sparkle, title: 'शुद्ध वज़न व HUID', titleEn: 'Net Weight & HUID', detail: 'हॉलमार्क नंबर और मिलीग्राम तक सटीक वजन', detailEn: 'Milligram precision weighing with hallmark HUID numbers printed on bill' },
      { icon: Scale, title: 'पुराना सोना एक्सचेंज', titleEn: 'Old Gold Trade-In', detail: 'पुराने गहने का भाव काटकर नेट अमाउंट निकालना आसान', detailEn: 'Effortlessly deduct old gold value and issue transparent exchange receipts' },
      { icon: Receipt, title: '3% ज्वेलरी GST बिल', titleEn: '3% Jewellery GST Bill', detail: 'सरकारी नियमों के अनुसार पक्का कानूनी इनवॉइस', detailEn: 'Legally compliant gold tax invoices adhering to BIS regulations' },
      { icon: MessageSquare, title: 'डिजिटल एस्टिमेट', titleEn: 'Digital Estimates', detail: 'खरीदारी से पहले ग्राहक को व्हाट्सएप पर कोटेशन भेजें', detailEn: 'Send sleek quotes and estimates to clients before final purchase' },
    ],
  },

  services: {
    id: 'services',
    title: 'Services & Repairs',
    hindiTitle: 'सर्विस, वर्कशॉप और रिपेयरिंग सेंटर',
    badge: 'Job Cards & Estimates',
    badgeEn: 'Job Cards & Estimates',
    icon: Wrench,
    desc: 'जॉब कार्ड, कस्टमर वाहन/डिवाइस हिस्ट्री, पार्ट्स + लेबर चार्ज और सर्विस एस्टिमेट',
    descEn: 'Intake job cards, vehicle/device history, parts + labor charges, and service reminders',
    tagline: 'रिपेयरिंग वर्कशॉप, ऑटो गैराज और सर्विस सेंटरों का पेशेवर मैनेजमेंट',
    taglineEn: 'Professional Management for Auto Garages, Service Centers & Repair Workshops',
    summary:
      'सर्विस और रिपेयरिंग बिजनेस में सबसे पहले ग्राहक को एस्टिमेट देना होता है, पार्ट्स और लेबर चार्ज अलग जोड़ने होते हैं, और काम पूरा होने पर सर्विस वारंटी देनी होती है।',
    summaryEn:
      'Service and repair businesses require giving upfront quotations, tracking spare parts consumed alongside mechanic labor fees, and sending automated next-service reminders.',
    heroImage: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=1000&auto=format&fit=crop&q=80',
    heroImageCaption: 'सर्विस सेंटर में जॉब कार्ड और पार्ट्स-लेबर बिलिंग',
    heroImageCaptionEn: 'Service workshop job cards and transparent parts & labor billing',
    popularItems: ['Automobile Repair', 'AC & Appliance Repair', 'Computer Service', 'Electrical Works', 'Installation'],
    popularItemsEn: ['Automobile Repair', 'AC & Appliance Repair', 'Computer Service', 'Electrical Works', 'Installation'],
    steps: [
      {
        number: '01',
        title: 'Step 1: Create Job Card & Estimate',
        hindiTitle: 'गाड़ी या डिवाइस आते ही जॉब कार्ड बनाएं',
        desc: 'ग्राहक का नाम, वाहन/डिवाइस नंबर, क्या समस्या है और काम पूरा होने का समय दर्ज करें। ग्राहक को व्हाट्सएप पर जॉब टोकन भेजें।',
        descEn: 'When a vehicle or appliance arrives, log customer details, vehicle/device number, reported issues, and estimated completion time. Send an instant job token via WhatsApp.',
        photo: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Technician checking vehicle and diagnostic equipment',
        photoCaption: 'काम का तरीका: गाड़ी/सामान जमा करते ही जॉब स्लिप दें',
        photoCaptionEn: 'How it works: Issue job card tokens upon device check-in',
        bulletPoints: ['ग्राहक की शिकायतें व शुरुआती निरीक्षण रिपोर्ट', 'अनुमानित लागत (Quotation) सीधे WhatsApp पर', 'काम की स्थिति: Pending, In Progress, Ready'],
        bulletPointsEn: ['Record customer complaints and initial diagnosis photos', 'Send upfront cost quotations directly via WhatsApp for approval', 'Status pipeline: Received, In Progress, Ready for Delivery'],
        highlight: 'काम शुरू होने से पहले ही ग्राहक से पारदर्शी सहमति',
        highlightEn: 'Ensure transparent customer consent before starting any repair work',
      },
      {
        number: '02',
        title: 'Step 2: Parts Used + Labor Service Bill',
        hindiTitle: 'स्पेयर पार्ट्स और लेबर चार्ज का अलग बिल',
        desc: 'रिपेयरिंग में जो नया पार्ट लगा उसका सामान स्टॉक से कटेगा, और साथ में मैकेनिक का लेबर चार्ज जुड़ेगा। पक्का GST बिल तैयार।',
        descEn: 'When closing the job, deduct replaced spare parts from store inventory and add labor service charges. Issue a professional GST invoice with next service due dates.',
        photo: 'https://images.unsplash.com/photo-1556742111-a301076d9d18?w=800&auto=format&fit=crop&q=80',
        photoAlt: 'Final service billing and checkout',
        photoCaption: 'काम का तरीका: पार्ट्स पर 18% और लेबर पर सर्विस चार्ज अलग',
        photoCaptionEn: 'How it works: Separate tax rates for spare parts and mechanic labor charges',
        bulletPoints: ['स्पेयर पार्ट्स की इन्वेंटरी अपने आप कम होगी', 'नेक्स्ट सर्विस की तारीख (Next Service Due Date) बिल पर छपेगी', 'सर्विस वारंटी की शर्तें स्पष्ट'],
        bulletPointsEn: ['Automatic inventory deduction for consumed spare parts', 'Next service due date printed on invoice and scheduled for SMS reminder', 'Clear warranty terms printed on repair work'],
        highlight: 'प्रोफेशनल सर्विस बिल से ग्राहक दोबारा सिर्फ आपकी दुकान पर आएगा',
        highlightEn: 'Professional service invoices that bring customers back for regular maintenance',
      },
    ],
    keyBenefits: [
      { icon: Wrench, title: 'जॉब कार्ड मैनेजमेंट', titleEn: 'Job Card Management', detail: 'कौन सा काम किसके पास पेंडिंग है, पूरा कंट्रोल', detailEn: 'Track technician assignment, work stages, and pending repairs in real time' },
      { icon: Boxes, title: 'स्पेयर पार्ट्स इन्वेंटरी', titleEn: 'Spare Parts Inventory', detail: 'दुकान में कौन सा पार्ट बचा है, तुरंत पता चले', detailEn: 'Real-time stock of filters, oils, parts, and hardware items' },
      { icon: Clock, title: 'सर्विस रिमाइंडर', titleEn: 'Next Service Reminders', detail: 'अगली सर्विस की तारीख आने पर ग्राहक को ऑटो मैसेज', detailEn: 'Automated WhatsApp reminders when client vehicle or appliance is due for service' },
      { icon: Receipt, title: 'पार्ट्स + लेबर इनवॉइस', titleEn: 'Parts + Labor Invoicing', detail: 'सामान और मजदूरी दोनों का अलग व साफ हिसाब', detailEn: 'Transparent breakdown separating material costs from service labor charges' },
    ],
  },
};

interface IndustryGuideModalProps {
  selectedId: IndustryKey | null;
  language?: 'en' | 'hi';
  onClose: () => void;
  onStartFree: () => void;
}

export const IndustryGuideModal: React.FC<IndustryGuideModalProps> = ({
  selectedId,
  language = 'en',
  onClose,
  onStartFree,
}) => {
  const [activeIndustryId, setActiveIndustryId] = useState<IndustryKey>(selectedId || 'kirana');
  const [currentLang, setCurrentLang] = useState<'en' | 'hi'>(language || 'en');

  useEffect(() => {
    if (language) {
      setCurrentLang(language);
    }
  }, [language]);

  if (!selectedId) return null;

  const current = INDUSTRIES_DATA[activeIndustryId] || INDUSTRIES_DATA.kirana;
  const CurrentIcon = current.icon;

  const handleSelectIndustry = (id: IndustryKey) => {
    setActiveIndustryId(id);
  };

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen bg-[#F5F8FC] flex flex-col overflow-hidden text-[#1E272E] animate-in fade-in duration-200">
      
      {/* 1. FULL-WIDTH TOP HEADER */}
      <header className="w-full bg-white border-b border-[#DFE6E9] px-4 sm:px-6 lg:px-8 py-3 shrink-0 shadow-xs z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          
          {/* Left: Back button & Active Industry info */}
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFE6E9] bg-[#F5F6FA] hover:bg-[#DFE6E9]/60 text-xs font-bold text-[#1E272E] transition cursor-pointer group shrink-0"
              title={currentLang === 'hi' ? 'वापस जाएं' : 'Back to Home'}
            >
              <ArrowLeft className="w-4 h-4 text-[#0984E3] group-hover:-translate-x-1 transition-transform" />
              <span className="hidden sm:inline">
                {currentLang === 'hi' ? 'वापस होम' : 'Back to Home'}
              </span>
            </button>

            <div className="h-5 w-[1px] bg-[#DFE6E9] hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0984E3] text-white flex items-center justify-center shadow-xs shrink-0">
                <CurrentIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-black text-[#1E272E] tracking-tight leading-tight">
                    {currentLang === 'hi' ? current.hindiTitle : current.title}
                  </h1>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#00CEC9]/15 text-[#0984E3] border border-[#00CEC9]/30">
                    {currentLang === 'hi' ? current.badge : (current.badgeEn || current.badge)}
                  </span>
                </div>
                <p className="text-[11px] text-[#636E72] font-medium hidden sm:block">
                  {currentLang === 'hi'
                    ? 'दुकानदारों के लिए विस्तृत सचित्र गाइड (Full-Screen Visual Guide)'
                    : 'Complete Step-by-Step Interactive Practical Guide with Photos'}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Language switch, Trial button, Close */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Direct Language Switcher */}
            <div className="flex items-center gap-1 bg-[#F5F6FA] p-1 rounded-xl border border-[#DFE6E9] text-xs font-bold">
              <button
                type="button"
                onClick={() => setCurrentLang('en')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  currentLang === 'en'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-[#636E72] hover:text-[#1E272E]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setCurrentLang('hi')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  currentLang === 'hi'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-[#636E72] hover:text-[#1E272E]'
                }`}
              >
                हिन्दी
              </button>
            </div>

            <button
              onClick={() => {
                onClose();
                onStartFree();
              }}
              className="hidden md:flex px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold items-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
            >
              <span>{currentLang === 'hi' ? 'फ्री ट्रायल चालू करें' : 'Start Free Trial'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0 cursor-pointer"
              aria-label="Close Full Screen"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 8 Industry Quick Tabs Horizontal Bar */}
        <div className="max-w-7xl mx-auto pt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-xs border-t border-[#DFE6E9]/60 mt-2">
          {(Object.keys(INDUSTRIES_DATA) as IndustryKey[]).map((key) => {
            const ind = INDUSTRIES_DATA[key];
            const isSelected = activeIndustryId === key;
            const TabIcon = ind.icon;
            return (
              <button
                key={key}
                onClick={() => handleSelectIndustry(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer shrink-0 text-xs ${
                  isSelected
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'bg-[#F5F6FA] text-[#636E72] hover:bg-[#DFE6E9]/60 border border-[#DFE6E9]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{currentLang === 'hi' ? ind.hindiTitle.split(' ')[0] : ind.title.split('&')[0].trim()}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* 2. FULL-SCREEN SCROLLABLE CONTENT BODY — 100% LIGHT SCREEN */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 text-left bg-[#F5F8FC]">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* Hero Banner with Authentic Photo & Key Promise */}
          <div className="rounded-3xl border border-[#DFE6E9] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="inline-block text-[11px] font-black uppercase tracking-wider text-[#0984E3] bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  {currentLang === 'hi' ? 'काम करने का सबसे आसान तरीका' : 'Simple & Effective Workflow'}
                </span>
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#1E272E] leading-snug">
                  {currentLang === 'hi' ? current.tagline : (current.taglineEn || current.tagline)}
                </h2>
                <p className="text-xs sm:text-sm text-[#636E72] leading-relaxed font-normal">
                  {currentLang === 'hi' ? current.summary : (current.summaryEn || current.summary)}
                </p>
              </div>

              {/* Popular Items Pills */}
              <div className="pt-2">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                  {currentLang === 'hi' ? 'आसानी से बिल करें (Popular Products):' : 'Popular Items & SKUs:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(currentLang === 'hi' ? current.popularItems : (current.popularItemsEn || current.popularItems)).map((item, idx) => (
                    <span
                      key={idx}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F5F6FA] border border-[#DFE6E9] text-[#1E272E] shadow-2xs"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Hero Photo Card — Light Screen Styling */}
            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[280px] bg-slate-100 flex flex-col justify-end border-t lg:border-t-0 lg:border-l border-[#DFE6E9] overflow-hidden">
              <img
                src={current.heroImage}
                alt={current.title}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 bg-white/95 backdrop-blur-xs border-t border-[#DFE6E9] text-[#1E272E] text-xs shadow-md">
                <p className="font-bold flex items-center gap-1.5 text-[#0984E3]">
                  <CheckCircle2 className="w-4 h-4 text-[#00B894] shrink-0" />
                  <span>{currentLang === 'hi' ? current.heroImageCaption : (current.heroImageCaptionEn || current.heroImageCaption)}</span>
                </p>
                <p className="text-[11px] text-[#636E72] mt-0.5 font-medium">VYAPARRISE POS • Verified for Indian Shops</p>
              </div>
            </div>
          </div>

          {/* Step-by-Step Use Guide (With Purpose Photos) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] pb-3">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-[#1E272E] flex items-center gap-2">
                  <PlayCircle className="w-5 h-5 text-[#0984E3]" />
                  <span>
                    {currentLang === 'hi'
                      ? 'दुकान में कैसे इस्तेमाल करें? (Step-by-Step Guide)'
                      : 'How to Use in Your Business (Step-by-Step Practical Guide)'}
                  </span>
                </h3>
                <p className="text-xs text-[#636E72] mt-0.5">
                  {currentLang === 'hi'
                    ? 'हर एक स्टेप का काम और उससे जुड़ा फोटो उदाहरण नीचे देखें:'
                    : 'See how each step works with real photographic examples below:'}
                </p>
              </div>
              <span className="text-xs font-bold text-[#0984E3] bg-blue-50 px-3 py-1 rounded-full hidden sm:inline-block">
                {currentLang === 'hi' ? '5 मिनट में सीखें' : 'Learn in 5 Mins'}
              </span>
            </div>

            <div className="space-y-6">
              {current.steps.map((step, idx) => {
                const stepTitle = currentLang === 'hi' ? step.hindiTitle : step.title;
                const stepSubTitle = currentLang === 'hi' ? step.title : null;
                const stepDesc = currentLang === 'hi' ? step.desc : (step.descEn || step.desc);
                const stepBullets = currentLang === 'hi' ? step.bulletPoints : (step.bulletPointsEn || step.bulletPoints);
                const stepHighlight = currentLang === 'hi' ? step.highlight : (step.highlightEn || step.highlight);
                const stepCaption = currentLang === 'hi' ? step.photoCaption : (step.photoCaptionEn || step.photoCaption);

                return (
                  <div
                    key={idx}
                    className="rounded-3xl border border-[#DFE6E9] bg-white p-5 sm:p-6 shadow-xs hover:border-[#0984E3]/40 transition space-y-4"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      
                      {/* Left: Step Details & Bullet Points */}
                      <div className="lg:col-span-7 space-y-3 order-2 lg:order-1">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-xl bg-[#0984E3] text-white text-xs font-black flex items-center justify-center shadow-xs shrink-0">
                            {step.number}
                          </span>
                          <div>
                            <h4 className="text-sm sm:text-base font-black text-[#1E272E]">
                              {stepTitle}
                            </h4>
                            {stepSubTitle && (
                              <p className="text-[11px] text-[#0984E3] font-bold">
                                {stepSubTitle}
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-[#636E72] leading-relaxed font-normal">
                          {stepDesc}
                        </p>

                        {/* Bullet points */}
                        <ul className="space-y-2 text-xs text-[#2D3436] pt-1">
                          {stepBullets.map((bp, bidx) => (
                            <li key={bidx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-[#00B894] shrink-0 mt-0.5" />
                              <span>{bp}</span>
                            </li>
                          ))}
                        </ul>

                        {/* Highlight pill */}
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold mt-2">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{stepHighlight}</span>
                        </div>
                      </div>

                      {/* Right: Purpose Photo Card — 100% Light Screen */}
                      <div className="lg:col-span-5 order-1 lg:order-2">
                        <div className="rounded-2xl overflow-hidden border border-[#DFE6E9] bg-slate-50 shadow-xs relative group">
                          <img
                            src={step.photo}
                            alt={step.photoAlt}
                            className="w-full h-48 sm:h-56 object-cover group-hover:scale-102 transition duration-300"
                            loading="lazy"
                          />
                          <div className="p-3 bg-white text-[#1E272E] text-[11px] border-t border-[#DFE6E9] flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span className="font-bold truncate text-[#2D3436]">{stepCaption}</span>
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Key 4 Benefits for this Industry */}
          <div className="space-y-3 pt-2">
            <h4 className="text-sm font-bold text-[#1E272E] uppercase tracking-wider">
              {currentLang === 'hi'
                ? `${current.hindiTitle} के लिए खास सुविधाएं (Key Features):`
                : `Key Features & Benefits for ${current.title}:`}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {current.keyBenefits.map((kb, idx) => {
                const BenefitIcon = kb.icon;
                const bTitle = currentLang === 'hi' ? kb.title : (kb.titleEn || kb.title);
                const bDetail = currentLang === 'hi' ? kb.detail : (kb.detailEn || kb.detail);

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white border border-[#DFE6E9] text-left space-y-2 shadow-2xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center font-bold">
                      <BenefitIcon className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-bold text-[#1E272E]">{bTitle}</p>
                    <p className="text-[11px] text-[#636E72] leading-relaxed">{bDetail}</p>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </main>

      {/* 3. FULL-WIDTH STICKY BOTTOM ACTION BAR — 100% LIGHT SCREEN */}
      <footer className="p-4 sm:p-5 border-t border-[#DFE6E9] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 shadow-md z-30">
        <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#1E272E] flex items-center gap-1.5">
              <span>
                {currentLang === 'hi'
                  ? `${current.hindiTitle} के लिए आज ही मुफ्त शुरू करें`
                  : `Start Free Trial for ${current.title}`}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-extrabold">
                100% Free Trial
              </span>
            </p>
            <p className="text-[11px] text-[#636E72]">
              {currentLang === 'hi'
                ? 'कोई क्रेडिट कार्ड नहीं चाहिए • 2 मिनट में दुकान रजिस्टर करें और पहला बिल बनाएं'
                : 'No credit card required • Register in 2 minutes and create your first bill'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 transition cursor-pointer"
            >
              {currentLang === 'hi' ? 'बंद करें (Close)' : 'Close'}
            </button>
            <button
              onClick={() => {
                onClose();
                onStartFree();
              }}
              className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#0770C2] hover:from-[#0770C2] hover:to-[#055b9e] text-white text-xs font-bold shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
            >
              <span>{currentLang === 'hi' ? `${current.hindiTitle.split(' ')[0]} डेमो चालू करें` : `Start ${current.title.split('&')[0].trim()} Demo`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
};
