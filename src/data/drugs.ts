import { Drug } from '@/types';
import Fuse from 'fuse.js';

export const drugDatabase: Drug[] = [
  // === ANALGESICS / ANTIPYRETICS ===
  {
    id: 'paracetamol', name: 'Paracetamol', genericName: 'Acetaminophen',
    brandNames: ['Dolo 650', 'Crocin', 'Calpol', 'Tylenol', 'Panadol', 'Metacin', 'P-500'],
    category: 'Analgesic / Antipyretic', halfLife: 2.5, bioavailability: 0.85,
    metabolism: 'Hepatic (CYP2E1, CYP1A2)',
    duplicateGroup: 'acetaminophen',
    ingredients: ['acetaminophen'],
    dosageOptionsMg: [250, 500, 650],
    maxDailyDoseMg: 4000,
    organImpact: { liver: 0.8, kidney: 0.2, cns: 0.1, bleeding: 0.05 },
    commonSideEffects: ['Nausea', 'Rash', 'Liver damage (overdose)'], rxcui: '161',
  },
  {
    id: 'tramadol', name: 'Tramadol', genericName: 'Tramadol',
    brandNames: ['Ultram', 'Contramal', 'Tramadol HCl'],
    category: 'Opioid Analgesic', halfLife: 6, bioavailability: 0.75,
    metabolism: 'Hepatic (CYP2D6, CYP3A4)',
    duplicateGroup: 'tramadol',
    ingredients: ['tramadol'],
    organImpact: { liver: 0.5, kidney: 0.3, cns: 0.8, bleeding: 0.05 },
    commonSideEffects: ['Nausea', 'Dizziness', 'Constipation', 'Dependence'], rxcui: '10689',
  },

  // === NSAIDs ===
  {
    id: 'ibuprofen', name: 'Ibuprofen', genericName: 'Ibuprofen',
    brandNames: ['Brufen', 'Advil', 'Motrin', 'Combiflam'],
    category: 'NSAID', halfLife: 2, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP2C9)',
    duplicateGroup: 'ibuprofen',
    ingredients: ['ibuprofen'],
    dosageOptionsMg: [200, 400, 600],
    maxDailyDoseMg: 2400,
    organImpact: { liver: 0.4, kidney: 0.6, cns: 0.1, bleeding: 0.7 },
    commonSideEffects: ['Stomach upset', 'Dizziness', 'GI bleeding'], rxcui: '5640',
  },
  {
    id: 'diclofenac', name: 'Diclofenac', genericName: 'Diclofenac',
    brandNames: ['Voveran', 'Voltaren', 'Diclomol', 'Reactin'],
    category: 'NSAID', halfLife: 2, bioavailability: 0.55,
    metabolism: 'Hepatic (CYP2C9)',
    duplicateGroup: 'diclofenac',
    ingredients: ['diclofenac'],
    organImpact: { liver: 0.5, kidney: 0.5, cns: 0.1, bleeding: 0.6 },
    commonSideEffects: ['GI upset', 'Headache', 'Edema'], rxcui: '3355',
  },
  {
    id: 'naproxen', name: 'Naproxen', genericName: 'Naproxen',
    brandNames: ['Aleve', 'Naprosyn', 'Naxdom'],
    category: 'NSAID', halfLife: 14, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP2C9)',
    duplicateGroup: 'naproxen',
    ingredients: ['naproxen'],
    organImpact: { liver: 0.4, kidney: 0.55, cns: 0.1, bleeding: 0.65 },
    commonSideEffects: ['Heartburn', 'Drowsiness', 'GI bleeding'], rxcui: '7258',
  },
  {
    id: 'mefenamic-acid', name: 'Mefenamic Acid', genericName: 'Mefenamic Acid',
    brandNames: ['Ponstan', 'Meftal', 'Meftal-Spas'],
    category: 'NSAID', halfLife: 2, bioavailability: 0.90,
    metabolism: 'Hepatic (CYP2C9)',
    organImpact: { liver: 0.45, kidney: 0.5, cns: 0.1, bleeding: 0.55 },
    commonSideEffects: ['Diarrhea', 'Nausea', 'Abdominal pain'], rxcui: '6671',
  },
  {
    id: 'piroxicam', name: 'Piroxicam', genericName: 'Piroxicam',
    brandNames: ['Feldene', 'Dolonex'],
    category: 'NSAID', halfLife: 50, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP2C9)',
    organImpact: { liver: 0.5, kidney: 0.5, cns: 0.1, bleeding: 0.7 },
    commonSideEffects: ['GI upset', 'Edema', 'Dizziness'], rxcui: '8356',
  },
  {
    id: 'celecoxib', name: 'Celecoxib', genericName: 'Celecoxib',
    brandNames: ['Celebrex', 'Cobix', 'Zycel'],
    category: 'NSAID (COX-2)', halfLife: 11, bioavailability: 0.40,
    metabolism: 'Hepatic (CYP2C9)',
    organImpact: { liver: 0.45, kidney: 0.35, cns: 0.1, bleeding: 0.3 },
    commonSideEffects: ['Headache', 'Abdominal pain', 'Dyspepsia'], rxcui: '140587',
  },
  {
    id: 'indomethacin', name: 'Indomethacin', genericName: 'Indomethacin',
    brandNames: ['Indocin', 'Indocap'],
    category: 'NSAID', halfLife: 4.5, bioavailability: 0.98,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.5, kidney: 0.5, cns: 0.3, bleeding: 0.7 },
    commonSideEffects: ['Headache', 'Dizziness', 'GI bleeding'], rxcui: '5691',
  },

  // === ANTIPLATELETS / ANTICOAGULANTS ===
  {
    id: 'aspirin', name: 'Aspirin', genericName: 'Acetylsalicylic Acid',
    brandNames: ['Disprin', 'Ecosprin', 'Aspirin', 'Bayer'],
    category: 'NSAID / Antiplatelet', halfLife: 4.5, bioavailability: 0.68,
    metabolism: 'Hepatic (esterases)',
    organImpact: { liver: 0.3, kidney: 0.3, cns: 0.1, bleeding: 0.85 },
    commonSideEffects: ['GI upset', 'Bleeding', 'Tinnitus'], rxcui: '1191',
  },
  {
    id: 'clopidogrel', name: 'Clopidogrel', genericName: 'Clopidogrel',
    brandNames: ['Clopilet', 'Plavix', 'Clopivas', 'Deplatt'],
    category: 'Antiplatelet', halfLife: 6, bioavailability: 0.50,
    metabolism: 'Hepatic (CYP2C19)',
    organImpact: { liver: 0.4, kidney: 0.2, cns: 0.05, bleeding: 0.8 },
    commonSideEffects: ['Bleeding', 'Bruising', 'Rash'], rxcui: '32968',
  },
  {
    id: 'warfarin', name: 'Warfarin', genericName: 'Warfarin',
    brandNames: ['Coumadin', 'Warf', 'Acitrom'],
    category: 'Anticoagulant', halfLife: 40, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP2C9, CYP3A4)',
    organImpact: { liver: 0.6, kidney: 0.15, cns: 0.05, bleeding: 0.95 },
    commonSideEffects: ['Bleeding', 'Bruising', 'Hemorrhage'], rxcui: '11289',
  },
  {
    id: 'rivaroxaban', name: 'Rivaroxaban', genericName: 'Rivaroxaban',
    brandNames: ['Xarelto', 'Xeralto'],
    category: 'Anticoagulant (DOAC)', halfLife: 9, bioavailability: 0.80,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.35, cns: 0.05, bleeding: 0.9 },
    commonSideEffects: ['Bleeding', 'Anemia', 'Dizziness'], rxcui: '1114195',
  },

  // === ANTIDIABETICS ===
  {
    id: 'metformin', name: 'Metformin', genericName: 'Metformin',
    brandNames: ['Glycomet', 'Glucophage', 'Obimet', 'Glyciphage'],
    category: 'Antidiabetic', halfLife: 5, bioavailability: 0.55,
    metabolism: 'Not metabolized (renal excretion)',
    organImpact: { liver: 0.15, kidney: 0.7, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Diarrhea', 'Lactic acidosis (rare)'], rxcui: '6809',
  },
  {
    id: 'glimepiride', name: 'Glimepiride', genericName: 'Glimepiride',
    brandNames: ['Amaryl', 'Glimestar', 'Glimy'],
    category: 'Antidiabetic (Sulfonylurea)', halfLife: 5, bioavailability: 0.60,
    metabolism: 'Hepatic (CYP2C9)',
    organImpact: { liver: 0.4, kidney: 0.35, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Hypoglycemia', 'Dizziness', 'Nausea'], rxcui: '25789',
  },
  {
    id: 'glipizide', name: 'Glipizide', genericName: 'Glipizide',
    brandNames: ['Glucotrol', 'Glynase'],
    category: 'Antidiabetic (Sulfonylurea)', halfLife: 4, bioavailability: 0.95,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.45, kidney: 0.3, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Hypoglycemia', 'Nausea', 'Weight gain'], rxcui: '4815',
  },
  {
    id: 'sitagliptin', name: 'Sitagliptin', genericName: 'Sitagliptin',
    brandNames: ['Januvia', 'Istavel', 'Zita'],
    category: 'Antidiabetic (DPP-4i)', halfLife: 12, bioavailability: 0.87,
    metabolism: 'Minimal hepatic, renal excretion',
    organImpact: { liver: 0.2, kidney: 0.5, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Nasopharyngitis', 'Pancreatitis (rare)'], rxcui: '593411',
  },
  {
    id: 'pioglitazone', name: 'Pioglitazone', genericName: 'Pioglitazone',
    brandNames: ['Actos', 'Pioz', 'Piozone'],
    category: 'Antidiabetic (TZD)', halfLife: 5, bioavailability: 0.83,
    metabolism: 'Hepatic (CYP2C8, CYP3A4)',
    organImpact: { liver: 0.55, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Weight gain', 'Edema', 'Fracture risk'], rxcui: '33738',
  },
  {
    id: 'empagliflozin', name: 'Empagliflozin', genericName: 'Empagliflozin',
    brandNames: ['Jardiance', 'Gibtulio'],
    category: 'Antidiabetic (SGLT2i)', halfLife: 12.4, bioavailability: 0.78,
    metabolism: 'Hepatic (glucuronidation)',
    organImpact: { liver: 0.15, kidney: 0.55, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['UTI', 'Genital infections', 'Dehydration'], rxcui: '1545653',
  },
  {
    id: 'dapagliflozin', name: 'Dapagliflozin', genericName: 'Dapagliflozin',
    brandNames: ['Forxiga', 'Farxiga', 'Oxra'],
    category: 'Antidiabetic (SGLT2i)', halfLife: 12.9, bioavailability: 0.78,
    metabolism: 'Hepatic (UGT1A9)',
    organImpact: { liver: 0.15, kidney: 0.55, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['UTI', 'Back pain', 'Hypotension'], rxcui: '1488564',
  },

  // === PPIs / ANTACIDS ===
  {
    id: 'pantoprazole', name: 'Pantoprazole', genericName: 'Pantoprazole',
    brandNames: ['Pantocid', 'Pan', 'Pan D', 'Pantop', 'Nexpro'],
    category: 'Proton Pump Inhibitor', halfLife: 1.5, bioavailability: 0.77,
    metabolism: 'Hepatic (CYP2C19, CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.2, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Diarrhea', 'Abdominal pain'], rxcui: '40790',
  },
  {
    id: 'omeprazole', name: 'Omeprazole', genericName: 'Omeprazole',
    brandNames: ['Omez', 'Prilosec', 'Ocid', 'Omecip'],
    category: 'Proton Pump Inhibitor', halfLife: 1, bioavailability: 0.40,
    metabolism: 'Hepatic (CYP2C19)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Nausea', 'Flatulence'], rxcui: '7646',
  },
  {
    id: 'esomeprazole', name: 'Esomeprazole', genericName: 'Esomeprazole',
    brandNames: ['Nexium', 'Neksium', 'Esoz'],
    category: 'Proton Pump Inhibitor', halfLife: 1.3, bioavailability: 0.64,
    metabolism: 'Hepatic (CYP2C19, CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Diarrhea', 'Nausea'], rxcui: '283742',
  },
  {
    id: 'rabeprazole', name: 'Rabeprazole', genericName: 'Rabeprazole',
    brandNames: ['Razo', 'Aciphex', 'Rabeloc'],
    category: 'Proton Pump Inhibitor', halfLife: 1.5, bioavailability: 0.52,
    metabolism: 'Hepatic (CYP2C19)',
    organImpact: { liver: 0.45, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Diarrhea', 'Pharyngitis'], rxcui: '35829',
  },
  {
    id: 'ranitidine', name: 'Ranitidine', genericName: 'Ranitidine',
    brandNames: ['Zantac', 'Rantac', 'Zinetac'],
    category: 'H2 Blocker', halfLife: 2.5, bioavailability: 0.50,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.3, kidney: 0.4, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Constipation', 'Diarrhea'], rxcui: '9143',
  },
  {
    id: 'domperidone', name: 'Domperidone', genericName: 'Domperidone',
    brandNames: ['Motilium', 'Domstal', 'Vomistop'],
    category: 'Prokinetic / Antiemetic', halfLife: 7.5, bioavailability: 0.15,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.35, kidney: 0.2, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Dry mouth', 'Headache', 'Galactorrhea'], rxcui: '3626',
  },

  // === ANTIBIOTICS ===
  {
    id: 'amoxicillin', name: 'Amoxicillin', genericName: 'Amoxicillin',
    brandNames: ['Augmentin', 'Mox', 'Amoxil', 'Novamox'],
    category: 'Antibiotic (Penicillin)', halfLife: 1, bioavailability: 0.90,
    metabolism: 'Hepatic (partial), Renal excretion',
    organImpact: { liver: 0.3, kidney: 0.5, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Diarrhea', 'Nausea', 'Rash'], rxcui: '723',
  },
  {
    id: 'azithromycin', name: 'Azithromycin', genericName: 'Azithromycin',
    brandNames: ['Azithral', 'Zithromax', 'Azee', 'Azicip'],
    category: 'Antibiotic (Macrolide)', halfLife: 68, bioavailability: 0.37,
    metabolism: 'Hepatic (demethylation)',
    organImpact: { liver: 0.6, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Diarrhea', 'Abdominal pain'], rxcui: '18631',
  },
  {
    id: 'ciprofloxacin', name: 'Ciprofloxacin', genericName: 'Ciprofloxacin',
    brandNames: ['Ciplox', 'Cipro', 'Cifran'],
    category: 'Antibiotic (Fluoroquinolone)', halfLife: 4, bioavailability: 0.70,
    metabolism: 'Hepatic (partial), Renal',
    organImpact: { liver: 0.35, kidney: 0.55, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Diarrhea', 'Tendon issues'], rxcui: '2551',
  },
  {
    id: 'levofloxacin', name: 'Levofloxacin', genericName: 'Levofloxacin',
    brandNames: ['Levaquin', 'Levoflox', 'Tavanic'],
    category: 'Antibiotic (Fluoroquinolone)', halfLife: 7, bioavailability: 0.99,
    metabolism: 'Minimal hepatic, renal excretion',
    organImpact: { liver: 0.25, kidney: 0.6, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Headache', 'Tendon damage'], rxcui: '82122',
  },
  {
    id: 'doxycycline', name: 'Doxycycline', genericName: 'Doxycycline',
    brandNames: ['Doxycap', 'Vibramycin', 'Doxylab'],
    category: 'Antibiotic (Tetracycline)', halfLife: 18, bioavailability: 0.93,
    metabolism: 'Hepatic (partial)',
    organImpact: { liver: 0.4, kidney: 0.3, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Photosensitivity', 'Nausea', 'Esophagitis'], rxcui: '3640',
  },
  {
    id: 'metronidazole', name: 'Metronidazole', genericName: 'Metronidazole',
    brandNames: ['Flagyl', 'Metrogyl', 'Aristogyl'],
    category: 'Antibiotic (Nitroimidazole)', halfLife: 8, bioavailability: 0.80,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.55, kidney: 0.25, cns: 0.25, bleeding: 0.0 },
    commonSideEffects: ['Metallic taste', 'Nausea', 'Neuropathy'], rxcui: '6922',
  },
  {
    id: 'cefixime', name: 'Cefixime', genericName: 'Cefixime',
    brandNames: ['Suprax', 'Cefix', 'Taxim-O'],
    category: 'Antibiotic (Cephalosporin)', halfLife: 3.5, bioavailability: 0.50,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.2, kidney: 0.55, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Diarrhea', 'Nausea', 'Abdominal pain'], rxcui: '25037',
  },
  {
    id: 'cephalexin', name: 'Cephalexin', genericName: 'Cephalexin',
    brandNames: ['Keflex', 'Sporidex', 'Ceporex'],
    category: 'Antibiotic (Cephalosporin)', halfLife: 1, bioavailability: 0.90,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.15, kidney: 0.6, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Diarrhea', 'Nausea', 'Rash'], rxcui: '2231',
  },
  {
    id: 'clindamycin', name: 'Clindamycin', genericName: 'Clindamycin',
    brandNames: ['Cleocin', 'Dalacin'],
    category: 'Antibiotic (Lincosamide)', halfLife: 3, bioavailability: 0.90,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.5, kidney: 0.2, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Diarrhea', 'C. diff risk', 'Rash'], rxcui: '2582',
  },
  {
    id: 'nitrofurantoin', name: 'Nitrofurantoin', genericName: 'Nitrofurantoin',
    brandNames: ['Macrobid', 'Furadantin'],
    category: 'Antibiotic (Nitrofuran)', halfLife: 0.5, bioavailability: 0.90,
    metabolism: 'Hepatic, renal',
    organImpact: { liver: 0.3, kidney: 0.55, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Pulmonary toxicity (long-term)', 'Headache'], rxcui: '7454',
  },

  // === ANTIHYPERTENSIVES ===
  {
    id: 'telmisartan', name: 'Telmisartan', genericName: 'Telmisartan',
    brandNames: ['Telma', 'Telmikind', 'Telvas', 'Micardis'],
    category: 'ARB (Antihypertensive)', halfLife: 24, bioavailability: 0.43,
    metabolism: 'Hepatic (glucuronidation)',
    organImpact: { liver: 0.4, kidney: 0.35, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Dizziness', 'Back pain', 'Sinusitis'], rxcui: '73494',
  },
  {
    id: 'losartan', name: 'Losartan', genericName: 'Losartan',
    brandNames: ['Losar', 'Cozaar', 'Repace', 'Losacar'],
    category: 'ARB (Antihypertensive)', halfLife: 6, bioavailability: 0.33,
    metabolism: 'Hepatic (CYP2C9, CYP3A4)',
    organImpact: { liver: 0.45, kidney: 0.35, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Dizziness', 'Fatigue', 'Hyperkalemia'], rxcui: '52175',
  },
  {
    id: 'amlodipine', name: 'Amlodipine', genericName: 'Amlodipine',
    brandNames: ['Amlong', 'Amlokind', 'Norvasc', 'Stamlo'],
    category: 'Calcium Channel Blocker', halfLife: 40, bioavailability: 0.64,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Edema', 'Dizziness', 'Flushing'], rxcui: '17767',
  },
  {
    id: 'metoprolol', name: 'Metoprolol', genericName: 'Metoprolol',
    brandNames: ['Betaloc', 'Lopressor', 'Met XL'],
    category: 'Beta Blocker', halfLife: 4, bioavailability: 0.50,
    metabolism: 'Hepatic (CYP2D6)',
    organImpact: { liver: 0.5, kidney: 0.2, cns: 0.3, bleeding: 0.0 },
    commonSideEffects: ['Fatigue', 'Dizziness', 'Bradycardia'], rxcui: '6918',
  },
  {
    id: 'atenolol', name: 'Atenolol', genericName: 'Atenolol',
    brandNames: ['Tenormin', 'Aten', 'Betacard'],
    category: 'Beta Blocker', halfLife: 7, bioavailability: 0.50,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.15, kidney: 0.5, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Fatigue', 'Cold extremities', 'Bradycardia'], rxcui: '1202',
  },
  {
    id: 'propranolol', name: 'Propranolol', genericName: 'Propranolol',
    brandNames: ['Inderal', 'Ciplar'],
    category: 'Beta Blocker', halfLife: 4, bioavailability: 0.26,
    metabolism: 'Hepatic (CYP2D6, CYP1A2)',
    organImpact: { liver: 0.55, kidney: 0.15, cns: 0.35, bleeding: 0.0 },
    commonSideEffects: ['Fatigue', 'Bradycardia', 'Depression'], rxcui: '8787',
  },
  {
    id: 'enalapril', name: 'Enalapril', genericName: 'Enalapril',
    brandNames: ['Vasotec', 'Enam', 'Envas'],
    category: 'ACE Inhibitor', halfLife: 11, bioavailability: 0.60,
    metabolism: 'Hepatic (hydrolysis to enalaprilat)',
    organImpact: { liver: 0.35, kidney: 0.45, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Cough', 'Hyperkalemia', 'Dizziness'], rxcui: '3827',
  },
  {
    id: 'ramipril', name: 'Ramipril', genericName: 'Ramipril',
    brandNames: ['Altace', 'Cardace', 'Ramilich'],
    category: 'ACE Inhibitor', halfLife: 13, bioavailability: 0.28,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.35, kidney: 0.45, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Cough', 'Dizziness', 'Hyperkalemia'], rxcui: '35296',
  },
  {
    id: 'hydrochlorothiazide', name: 'Hydrochlorothiazide', genericName: 'Hydrochlorothiazide',
    brandNames: ['Microzide', 'Aquazide', 'Esidrex'],
    category: 'Diuretic (Thiazide)', halfLife: 10, bioavailability: 0.70,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.1, kidney: 0.6, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Hypokalemia', 'Dizziness', 'Hyperuricemia'], rxcui: '5487',
  },
  {
    id: 'furosemide', name: 'Furosemide', genericName: 'Furosemide',
    brandNames: ['Lasix', 'Frusenex', 'Frusol'],
    category: 'Diuretic (Loop)', halfLife: 2, bioavailability: 0.50,
    metabolism: 'Hepatic (partial), renal',
    organImpact: { liver: 0.2, kidney: 0.7, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Dehydration', 'Hypokalemia', 'Ototoxicity'], rxcui: '4603',
  },
  {
    id: 'spironolactone', name: 'Spironolactone', genericName: 'Spironolactone',
    brandNames: ['Aldactone', 'Spiromide'],
    category: 'Diuretic (K-sparing)', halfLife: 1.4, bioavailability: 0.73,
    metabolism: 'Hepatic (canrenone)',
    organImpact: { liver: 0.4, kidney: 0.5, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Hyperkalemia', 'Gynecomastia', 'Dizziness'], rxcui: '9997',
  },
  {
    id: 'nifedipine', name: 'Nifedipine', genericName: 'Nifedipine',
    brandNames: ['Adalat', 'Depin', 'Procardia'],
    category: 'Calcium Channel Blocker', halfLife: 2, bioavailability: 0.50,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Flushing', 'Edema'], rxcui: '7417',
  },
  {
    id: 'prazosin', name: 'Prazosin', genericName: 'Prazosin',
    brandNames: ['Minipress', 'Prazopress'],
    category: 'Alpha Blocker', halfLife: 3, bioavailability: 0.60,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.4, kidney: 0.2, cns: 0.25, bleeding: 0.0 },
    commonSideEffects: ['Orthostatic hypotension', 'Dizziness', 'Headache'], rxcui: '8629',
  },

  // === STATINS / LIPID-LOWERING ===
  {
    id: 'atorvastatin', name: 'Atorvastatin', genericName: 'Atorvastatin',
    brandNames: ['Atorva', 'Lipitor', 'Tonact', 'Storvas'],
    category: 'Statin', halfLife: 14, bioavailability: 0.14,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.75, kidney: 0.1, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Muscle pain', 'Headache', 'Nausea'], rxcui: '83367',
  },
  {
    id: 'rosuvastatin', name: 'Rosuvastatin', genericName: 'Rosuvastatin',
    brandNames: ['Crestor', 'Rosuvas', 'Rozavel'],
    category: 'Statin', halfLife: 19, bioavailability: 0.20,
    metabolism: 'Hepatic (CYP2C9)',
    organImpact: { liver: 0.7, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Muscle pain', 'Headache', 'Constipation'], rxcui: '301542',
  },
  {
    id: 'fenofibrate', name: 'Fenofibrate', genericName: 'Fenofibrate',
    brandNames: ['Tricor', 'Lipicard', 'Fenolip'],
    category: 'Fibrate', halfLife: 20, bioavailability: 0.81,
    metabolism: 'Hepatic (esterases)',
    organImpact: { liver: 0.55, kidney: 0.3, cns: 0.05, bleeding: 0.1 },
    commonSideEffects: ['Abdominal pain', 'Myalgia', 'Liver enzyme elevation'], rxcui: '8703',
  },

  // === ANTIHISTAMINES ===
  {
    id: 'cetirizine', name: 'Cetirizine', genericName: 'Cetirizine',
    brandNames: ['Zyrtec', 'Cetzine', 'Okacet', 'Alerid'],
    category: 'Antihistamine', halfLife: 8, bioavailability: 0.70,
    metabolism: 'Minimal hepatic',
    organImpact: { liver: 0.15, kidney: 0.4, cns: 0.5, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dry mouth', 'Fatigue'], rxcui: '20610',
  },
  {
    id: 'loratadine', name: 'Loratadine', genericName: 'Loratadine',
    brandNames: ['Claritin', 'Lorfast', 'Alaspan'],
    category: 'Antihistamine', halfLife: 8, bioavailability: 0.40,
    metabolism: 'Hepatic (CYP3A4, CYP2D6)',
    organImpact: { liver: 0.3, kidney: 0.25, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Dry mouth', 'Fatigue'], rxcui: '28889',
  },
  {
    id: 'fexofenadine', name: 'Fexofenadine', genericName: 'Fexofenadine',
    brandNames: ['Allegra', 'Fexova', 'Telfast'],
    category: 'Antihistamine', halfLife: 14, bioavailability: 0.33,
    metabolism: 'Minimal hepatic',
    organImpact: { liver: 0.1, kidney: 0.35, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Nausea', 'Dizziness'], rxcui: '24995',
  },
  {
    id: 'chlorpheniramine', name: 'Chlorpheniramine', genericName: 'Chlorpheniramine',
    brandNames: ['Chlor-Trimeton', 'Piriton', 'Avil'],
    category: 'Antihistamine (1st gen)', halfLife: 24, bioavailability: 0.40,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.3, kidney: 0.2, cns: 0.7, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dry mouth', 'Urinary retention'], rxcui: '2264',
  },
  {
    id: 'hydroxyzine', name: 'Hydroxyzine', genericName: 'Hydroxyzine',
    brandNames: ['Atarax', 'Vistaril'],
    category: 'Antihistamine / Anxiolytic', halfLife: 20, bioavailability: 0.80,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.4, kidney: 0.2, cns: 0.7, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dry mouth', 'Dizziness'], rxcui: '5553',
  },

  // === ANXIOLYTICS / SEDATIVES / ANTIDEPRESSANTS ===
  {
    id: 'alprazolam', name: 'Alprazolam', genericName: 'Alprazolam',
    brandNames: ['Alprax', 'Xanax', 'Restyl', 'Alzolam'],
    category: 'Benzodiazepine', halfLife: 11, bioavailability: 0.90,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.1, cns: 0.9, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Confusion', 'Dependence'], rxcui: '596',
  },
  {
    id: 'diazepam', name: 'Diazepam', genericName: 'Diazepam',
    brandNames: ['Valium', 'Calmpose'],
    category: 'Benzodiazepine', halfLife: 48, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP3A4, CYP2C19)',
    organImpact: { liver: 0.55, kidney: 0.1, cns: 0.9, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Muscle weakness', 'Dependence'], rxcui: '3322',
  },
  {
    id: 'clonazepam', name: 'Clonazepam', genericName: 'Clonazepam',
    brandNames: ['Klonopin', 'Rivotril', 'Clonotril'],
    category: 'Benzodiazepine', halfLife: 35, bioavailability: 0.90,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.1, cns: 0.9, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Ataxia', 'Dependence'], rxcui: '2598',
  },
  {
    id: 'zolpidem', name: 'Zolpidem', genericName: 'Zolpidem',
    brandNames: ['Ambien', 'Zolfresh', 'Stilnox'],
    category: 'Sedative-Hypnotic', halfLife: 2.5, bioavailability: 0.70,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.4, kidney: 0.1, cns: 0.85, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Headache', 'Amnesia'], rxcui: '39993',
  },
  {
    id: 'escitalopram', name: 'Escitalopram', genericName: 'Escitalopram',
    brandNames: ['Lexapro', 'Cipralex', 'Nexito', 'S-Citadep'],
    category: 'Antidepressant (SSRI)', halfLife: 30, bioavailability: 0.80,
    metabolism: 'Hepatic (CYP3A4, CYP2C19)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.7, bleeding: 0.15 },
    commonSideEffects: ['Nausea', 'Insomnia', 'Sexual dysfunction'], rxcui: '321988',
  },
  {
    id: 'sertraline', name: 'Sertraline', genericName: 'Sertraline',
    brandNames: ['Zoloft', 'Serlift', 'Daxid'],
    category: 'Antidepressant (SSRI)', halfLife: 26, bioavailability: 0.44,
    metabolism: 'Hepatic (CYP2B6, CYP2C19)',
    organImpact: { liver: 0.55, kidney: 0.1, cns: 0.65, bleeding: 0.15 },
    commonSideEffects: ['Nausea', 'Diarrhea', 'Insomnia'], rxcui: '36437',
  },
  {
    id: 'fluoxetine', name: 'Fluoxetine', genericName: 'Fluoxetine',
    brandNames: ['Prozac', 'Fludac', 'Flunil'],
    category: 'Antidepressant (SSRI)', halfLife: 72, bioavailability: 0.72,
    metabolism: 'Hepatic (CYP2D6)',
    organImpact: { liver: 0.6, kidney: 0.1, cns: 0.7, bleeding: 0.15 },
    commonSideEffects: ['Nausea', 'Insomnia', 'Anxiety'], rxcui: '4493',
  },
  {
    id: 'amitriptyline', name: 'Amitriptyline', genericName: 'Amitriptyline',
    brandNames: ['Elavil', 'Tryptomer', 'Sarotena'],
    category: 'Antidepressant (TCA)', halfLife: 25, bioavailability: 0.48,
    metabolism: 'Hepatic (CYP2D6, CYP3A4)',
    organImpact: { liver: 0.6, kidney: 0.15, cns: 0.8, bleeding: 0.05 },
    commonSideEffects: ['Drowsiness', 'Dry mouth', 'Weight gain'], rxcui: '704',
  },
  {
    id: 'duloxetine', name: 'Duloxetine', genericName: 'Duloxetine',
    brandNames: ['Cymbalta', 'Duzela', 'Dulane'],
    category: 'Antidepressant (SNRI)', halfLife: 12, bioavailability: 0.50,
    metabolism: 'Hepatic (CYP1A2, CYP2D6)',
    organImpact: { liver: 0.6, kidney: 0.15, cns: 0.65, bleeding: 0.1 },
    commonSideEffects: ['Nausea', 'Dry mouth', 'Dizziness'], rxcui: '72625',
  },
  {
    id: 'mirtazapine', name: 'Mirtazapine', genericName: 'Mirtazapine',
    brandNames: ['Remeron', 'Mirtaz'],
    category: 'Antidepressant (NaSSA)', halfLife: 30, bioavailability: 0.50,
    metabolism: 'Hepatic (CYP1A2, CYP2D6, CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.75, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Weight gain', 'Dry mouth'], rxcui: '15996',
  },

  // === ANTIEPILEPTICS ===
  {
    id: 'gabapentin', name: 'Gabapentin', genericName: 'Gabapentin',
    brandNames: ['Neurontin', 'Gabapin', 'Gabator'],
    category: 'Anticonvulsant', halfLife: 6, bioavailability: 0.60,
    metabolism: 'Not metabolized, renal excretion',
    organImpact: { liver: 0.05, kidney: 0.5, cns: 0.7, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dizziness', 'Ataxia'], rxcui: '25480',
  },
  {
    id: 'pregabalin', name: 'Pregabalin', genericName: 'Pregabalin',
    brandNames: ['Lyrica', 'Pregastar', 'Pregalin'],
    category: 'Anticonvulsant', halfLife: 6, bioavailability: 0.90,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.05, kidney: 0.5, cns: 0.75, bleeding: 0.0 },
    commonSideEffects: ['Dizziness', 'Drowsiness', 'Weight gain'], rxcui: '187832',
  },
  {
    id: 'carbamazepine', name: 'Carbamazepine', genericName: 'Carbamazepine',
    brandNames: ['Tegretol', 'Zen Retard', 'Mazetol'],
    category: 'Anticonvulsant', halfLife: 16, bioavailability: 0.85,
    metabolism: 'Hepatic (CYP3A4, auto-induction)',
    organImpact: { liver: 0.7, kidney: 0.2, cns: 0.6, bleeding: 0.1 },
    commonSideEffects: ['Dizziness', 'Nausea', 'Agranulocytosis (rare)'], rxcui: '2002',
  },
  {
    id: 'valproate', name: 'Valproic Acid', genericName: 'Valproic Acid',
    brandNames: ['Depakote', 'Valparin', 'Epilim'],
    category: 'Anticonvulsant', halfLife: 12, bioavailability: 0.90,
    metabolism: 'Hepatic (glucuronidation, beta-oxidation)',
    organImpact: { liver: 0.8, kidney: 0.15, cns: 0.5, bleeding: 0.2 },
    commonSideEffects: ['Weight gain', 'Tremor', 'Hepatotoxicity'], rxcui: '11118',
  },
  {
    id: 'phenytoin', name: 'Phenytoin', genericName: 'Phenytoin',
    brandNames: ['Dilantin', 'Eptoin', 'Phenytek'],
    category: 'Anticonvulsant', halfLife: 22, bioavailability: 0.85,
    metabolism: 'Hepatic (CYP2C9, CYP2C19)',
    organImpact: { liver: 0.75, kidney: 0.15, cns: 0.55, bleeding: 0.1 },
    commonSideEffects: ['Gingival hyperplasia', 'Nystagmus', 'Ataxia'], rxcui: '8183',
  },
  {
    id: 'levetiracetam', name: 'Levetiracetam', genericName: 'Levetiracetam',
    brandNames: ['Keppra', 'Levipil', 'Levera'],
    category: 'Anticonvulsant', halfLife: 7, bioavailability: 0.95,
    metabolism: 'Minimal hepatic, renal excretion',
    organImpact: { liver: 0.1, kidney: 0.55, cns: 0.5, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Behavioral changes', 'Weakness'], rxcui: '39998',
  },

  // === THYROID ===
  {
    id: 'levothyroxine', name: 'Levothyroxine', genericName: 'Levothyroxine',
    brandNames: ['Thyronorm', 'Eltroxin', 'Synthroid', 'Thyrox'],
    category: 'Thyroid Hormone', halfLife: 168, bioavailability: 0.50,
    metabolism: 'Hepatic (deiodination)',
    organImpact: { liver: 0.3, kidney: 0.1, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Palpitations', 'Weight loss', 'Insomnia'], rxcui: '10582',
  },

  // === RESPIRATORY ===
  {
    id: 'montelukast', name: 'Montelukast', genericName: 'Montelukast',
    brandNames: ['Montair', 'Singulair', 'Montek', 'Montina'],
    category: 'Leukotriene Receptor Antagonist', halfLife: 5, bioavailability: 0.64,
    metabolism: 'Hepatic (CYP3A4, CYP2C9)',
    organImpact: { liver: 0.5, kidney: 0.1, cns: 0.25, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Mood changes', 'Abdominal pain'], rxcui: '88249',
  },
  {
    id: 'salbutamol', name: 'Salbutamol', genericName: 'Albuterol',
    brandNames: ['Ventolin', 'Asthalin', 'ProAir'],
    category: 'Bronchodilator (SABA)', halfLife: 4, bioavailability: 0.50,
    metabolism: 'Hepatic (sulfation)',
    organImpact: { liver: 0.2, kidney: 0.3, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Tremor', 'Tachycardia', 'Headache'], rxcui: '435',
  },
  {
    id: 'theophylline', name: 'Theophylline', genericName: 'Theophylline',
    brandNames: ['Theo-Dur', 'Deriphyllin', 'Uniphyl'],
    category: 'Bronchodilator (Methylxanthine)', halfLife: 8, bioavailability: 0.96,
    metabolism: 'Hepatic (CYP1A2)',
    organImpact: { liver: 0.55, kidney: 0.2, cns: 0.35, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Tachycardia', 'Insomnia'], rxcui: '10438',
  },

  // === CORTICOSTEROIDS ===
  {
    id: 'prednisolone', name: 'Prednisolone', genericName: 'Prednisolone',
    brandNames: ['Omnacortil', 'Wysolone', 'Prelone'],
    category: 'Corticosteroid', halfLife: 3, bioavailability: 0.82,
    metabolism: 'Hepatic',
    organImpact: { liver: 0.5, kidney: 0.2, cns: 0.25, bleeding: 0.1 },
    commonSideEffects: ['Weight gain', 'Hyperglycemia', 'Osteoporosis'], rxcui: '8638',
  },
  {
    id: 'dexamethasone', name: 'Dexamethasone', genericName: 'Dexamethasone',
    brandNames: ['Decadron', 'Dexona', 'Dexsol'],
    category: 'Corticosteroid', halfLife: 4, bioavailability: 0.80,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.45, kidney: 0.2, cns: 0.3, bleeding: 0.1 },
    commonSideEffects: ['Insomnia', 'Hyperglycemia', 'Mood changes'], rxcui: '3264',
  },

  // === ANTIFUNGALS ===
  {
    id: 'fluconazole', name: 'Fluconazole', genericName: 'Fluconazole',
    brandNames: ['Diflucan', 'Forcan', 'Flucos'],
    category: 'Antifungal (Azole)', halfLife: 30, bioavailability: 0.90,
    metabolism: 'Hepatic (CYP2C9, CYP3A4)',
    organImpact: { liver: 0.65, kidney: 0.3, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Nausea', 'Hepatotoxicity'], rxcui: '4450',
  },
  {
    id: 'itraconazole', name: 'Itraconazole', genericName: 'Itraconazole',
    brandNames: ['Sporanox', 'Canditral'],
    category: 'Antifungal (Azole)', halfLife: 21, bioavailability: 0.55,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.7, kidney: 0.15, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Rash', 'Heart failure (rare)'], rxcui: '28031',
  },

  // === ANTIEMETICS ===
  {
    id: 'ondansetron', name: 'Ondansetron', genericName: 'Ondansetron',
    brandNames: ['Zofran', 'Emeset', 'Ondem'],
    category: 'Antiemetic (5-HT3)', halfLife: 4, bioavailability: 0.60,
    metabolism: 'Hepatic (CYP3A4, CYP1A2)',
    organImpact: { liver: 0.4, kidney: 0.2, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Constipation', 'QT prolongation'], rxcui: '26225',
  },

  // === MUSCLE RELAXANTS ===
  {
    id: 'tizanidine', name: 'Tizanidine', genericName: 'Tizanidine',
    brandNames: ['Zanaflex', 'Tizan', 'Sirdalud'],
    category: 'Muscle Relaxant', halfLife: 2.5, bioavailability: 0.40,
    metabolism: 'Hepatic (CYP1A2)',
    organImpact: { liver: 0.5, kidney: 0.2, cns: 0.7, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dry mouth', 'Hypotension'], rxcui: '10502',
  },
  {
    id: 'baclofen', name: 'Baclofen', genericName: 'Baclofen',
    brandNames: ['Lioresal', 'Baclof'],
    category: 'Muscle Relaxant', halfLife: 4, bioavailability: 0.70,
    metabolism: 'Hepatic (partial), renal',
    organImpact: { liver: 0.25, kidney: 0.4, cns: 0.7, bleeding: 0.0 },
    commonSideEffects: ['Drowsiness', 'Dizziness', 'Weakness'], rxcui: '1292',
  },

  // === ANTIGOUT ===
  {
    id: 'allopurinol', name: 'Allopurinol', genericName: 'Allopurinol',
    brandNames: ['Zyloprim', 'Zyloric'],
    category: 'Antigout (XO Inhibitor)', halfLife: 2, bioavailability: 0.80,
    metabolism: 'Hepatic (to oxypurinol)',
    organImpact: { liver: 0.35, kidney: 0.5, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Rash', 'GI upset', 'Hepatotoxicity (rare)'], rxcui: '519',
  },
  {
    id: 'colchicine', name: 'Colchicine', genericName: 'Colchicine',
    brandNames: ['Colcrys', 'Zycolchin'],
    category: 'Antigout', halfLife: 30, bioavailability: 0.45,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.45, kidney: 0.4, cns: 0.1, bleeding: 0.05 },
    commonSideEffects: ['Diarrhea', 'Nausea', 'Myopathy'], rxcui: '2683',
  },

  // === ANTIPSYCHOTICS ===
  {
    id: 'olanzapine', name: 'Olanzapine', genericName: 'Olanzapine',
    brandNames: ['Zyprexa', 'Olanex', 'Oleanz'],
    category: 'Antipsychotic (Atypical)', halfLife: 33, bioavailability: 0.60,
    metabolism: 'Hepatic (CYP1A2, CYP2D6)',
    organImpact: { liver: 0.55, kidney: 0.15, cns: 0.85, bleeding: 0.0 },
    commonSideEffects: ['Weight gain', 'Sedation', 'Metabolic syndrome'], rxcui: '61381',
  },
  {
    id: 'quetiapine', name: 'Quetiapine', genericName: 'Quetiapine',
    brandNames: ['Seroquel', 'Quel', 'Q-Mind'],
    category: 'Antipsychotic (Atypical)', halfLife: 7, bioavailability: 0.73,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.5, kidney: 0.15, cns: 0.85, bleeding: 0.0 },
    commonSideEffects: ['Sedation', 'Weight gain', 'Dizziness'], rxcui: '51272',
  },
  {
    id: 'risperidone', name: 'Risperidone', genericName: 'Risperidone',
    brandNames: ['Risperdal', 'Risdone', 'Risnia'],
    category: 'Antipsychotic (Atypical)', halfLife: 6, bioavailability: 0.70,
    metabolism: 'Hepatic (CYP2D6)',
    organImpact: { liver: 0.45, kidney: 0.2, cns: 0.8, bleeding: 0.0 },
    commonSideEffects: ['Weight gain', 'Prolactin elevation', 'EPS'], rxcui: '35636',
  },

  // === ANTIMALARIALS ===
  {
    id: 'hydroxychloroquine', name: 'Hydroxychloroquine', genericName: 'Hydroxychloroquine',
    brandNames: ['Plaquenil', 'HCQS', 'Oxcq'],
    category: 'Antimalarial / Immunomodulator', halfLife: 40, bioavailability: 0.74,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.4, kidney: 0.35, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Retinopathy', 'Nausea', 'QT prolongation'], rxcui: '5521',
  },

  // === IMMUNOSUPPRESSANTS ===
  {
    id: 'methotrexate', name: 'Methotrexate', genericName: 'Methotrexate',
    brandNames: ['Trexall', 'Folitrax', 'Imutrex'],
    category: 'Immunosuppressant / DMARD', halfLife: 6, bioavailability: 0.64,
    metabolism: 'Hepatic, intracellular polyglutamation',
    organImpact: { liver: 0.8, kidney: 0.5, cns: 0.15, bleeding: 0.15 },
    commonSideEffects: ['Nausea', 'Hepatotoxicity', 'Bone marrow suppression'], rxcui: '6851',
  },

  // === VITAMINS / SUPPLEMENTS ===
  {
    id: 'vitamin-d3', name: 'Vitamin D3', genericName: 'Cholecalciferol',
    brandNames: ['D3-60K', 'Uprise D3', 'Calcirol', 'Tayo'],
    category: 'Supplement', halfLife: 336, bioavailability: 0.55,
    metabolism: 'Hepatic (25-hydroxylation)',
    organImpact: { liver: 0.15, kidney: 0.2, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Hypercalcemia (high dose)', 'Nausea'], rxcui: '11253',
  },
  {
    id: 'iron-supplement', name: 'Ferrous Sulfate', genericName: 'Ferrous Sulfate',
    brandNames: ['Orofer', 'Autrin', 'Feosol'],
    category: 'Supplement (Iron)', halfLife: 6, bioavailability: 0.15,
    metabolism: 'GI absorption, no hepatic metabolism',
    organImpact: { liver: 0.15, kidney: 0.1, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Constipation', 'Nausea', 'Dark stools'], rxcui: '4471',
  },
  {
    id: 'calcium-carbonate', name: 'Calcium Carbonate', genericName: 'Calcium Carbonate',
    brandNames: ['Shelcal', 'Tums', 'Os-Cal'],
    category: 'Supplement (Calcium)', halfLife: 6, bioavailability: 0.30,
    metabolism: 'GI absorption',
    organImpact: { liver: 0.05, kidney: 0.2, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Constipation', 'Gas', 'Kidney stones (high dose)'], rxcui: '1897',
  },
  {
    id: 'folic-acid', name: 'Folic Acid', genericName: 'Folic Acid',
    brandNames: ['Folvite', 'Folicare'],
    category: 'Supplement (B9)', halfLife: 3.5, bioavailability: 0.85,
    metabolism: 'Hepatic (dihydrofolate reductase)',
    organImpact: { liver: 0.1, kidney: 0.15, cns: 0.05, bleeding: 0.0 },
    commonSideEffects: ['Generally well-tolerated'], rxcui: '4511',
  },

  // === MISCELLANEOUS ===
  {
    id: 'sildenafil', name: 'Sildenafil', genericName: 'Sildenafil',
    brandNames: ['Viagra', 'Manforce', 'Penegra'],
    category: 'PDE5 Inhibitor', halfLife: 4, bioavailability: 0.41,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.45, kidney: 0.15, cns: 0.15, bleeding: 0.0 },
    commonSideEffects: ['Headache', 'Flushing', 'Visual disturbance'], rxcui: '136411',
  },
  {
    id: 'tamsulosin', name: 'Tamsulosin', genericName: 'Tamsulosin',
    brandNames: ['Flomax', 'Urimax', 'Contiflo'],
    category: 'Alpha Blocker (Urological)', halfLife: 14, bioavailability: 0.90,
    metabolism: 'Hepatic (CYP3A4, CYP2D6)',
    organImpact: { liver: 0.4, kidney: 0.2, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Dizziness', 'Retrograde ejaculation', 'Rhinitis'], rxcui: '77492',
  },
  {
    id: 'finasteride', name: 'Finasteride', genericName: 'Finasteride',
    brandNames: ['Propecia', 'Finpecia', 'Finax'],
    category: '5-alpha Reductase Inhibitor', halfLife: 6, bioavailability: 0.63,
    metabolism: 'Hepatic (CYP3A4)',
    organImpact: { liver: 0.4, kidney: 0.15, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Sexual dysfunction', 'Gynecomastia', 'Depression'], rxcui: '72435',
  },
  {
    id: 'isotretinoin', name: 'Isotretinoin', genericName: 'Isotretinoin',
    brandNames: ['Accutane', 'Isotroin', 'Tretiva'],
    category: 'Retinoid', halfLife: 20, bioavailability: 0.25,
    metabolism: 'Hepatic (CYP2C8, CYP3A4)',
    organImpact: { liver: 0.7, kidney: 0.15, cns: 0.2, bleeding: 0.0 },
    commonSideEffects: ['Dry skin', 'Teratogenicity', 'Liver enzyme elevation'], rxcui: '6064',
  },
  {
    id: 'lithium', name: 'Lithium', genericName: 'Lithium Carbonate',
    brandNames: ['Eskalith', 'Lithosun', 'Licab'],
    category: 'Mood Stabilizer', halfLife: 24, bioavailability: 0.95,
    metabolism: 'Not metabolized, renal excretion',
    organImpact: { liver: 0.05, kidney: 0.8, cns: 0.6, bleeding: 0.0 },
    commonSideEffects: ['Tremor', 'Polyuria', 'Thyroid dysfunction'], rxcui: '6448',
  },
  {
    id: 'acyclovir', name: 'Acyclovir', genericName: 'Acyclovir',
    brandNames: ['Zovirax', 'Acivir'],
    category: 'Antiviral', halfLife: 3, bioavailability: 0.20,
    metabolism: 'Minimal, renal excretion',
    organImpact: { liver: 0.15, kidney: 0.6, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Headache', 'Nephrotoxicity (IV)'], rxcui: '281',
  },
  {
    id: 'donepezil', name: 'Donepezil', genericName: 'Donepezil',
    brandNames: ['Aricept', 'Donep'],
    category: 'Cholinesterase Inhibitor', halfLife: 70, bioavailability: 0.95,
    metabolism: 'Hepatic (CYP2D6, CYP3A4)',
    organImpact: { liver: 0.45, kidney: 0.15, cns: 0.6, bleeding: 0.0 },
    commonSideEffects: ['Nausea', 'Diarrhea', 'Insomnia'], rxcui: '135447',
  },
  {
    id: 'loperamide', name: 'Loperamide', genericName: 'Loperamide',
    brandNames: ['Imodium', 'Lopamide', 'Eldoper'],
    category: 'Antidiarrheal', halfLife: 11, bioavailability: 0.01,
    metabolism: 'Hepatic (CYP3A4, CYP2C8)',
    organImpact: { liver: 0.3, kidney: 0.1, cns: 0.1, bleeding: 0.0 },
    commonSideEffects: ['Constipation', 'Abdominal cramps', 'Dizziness'], rxcui: '6468',
  },
];

// === SEARCH ENGINE (LOCAL PRIMARY) ===

const fuse = new Fuse(drugDatabase, {
  keys: [
    { name: 'name', weight: 0.5 },
    { name: 'genericName', weight: 0.3 },
    { name: 'brandNames', weight: 0.2 },
  ],
  threshold: 0.35, // fairly strict to keep relevance high
  ignoreLocation: true,
  minMatchCharLength: 1,
});

// Small memo cache to avoid repeating local scoring on identical queries.
// Kept intentionally bounded to prevent unbounded memory growth.
const searchCache = new Map<string, Drug[]>();
const searchCacheKeys: string[] = [];

export function searchDrugs(query: string): Drug[] {
  if (!query || query.length < 1) return [];
  const q = query.toLowerCase().trim();

  const cached = searchCache.get(q);
  if (cached) return [...cached];

  const prefixMatches = drugDatabase.filter(d =>
    d.name.toLowerCase().startsWith(q) ||
    d.genericName.toLowerCase().startsWith(q) ||
    d.brandNames.some(b => b.toLowerCase().startsWith(q))
  );

  const getPrefixScore = (d: Drug): number => {
    const nameLower = d.name.toLowerCase();
    const genericLower = d.genericName.toLowerCase();
    let best = 0;

    if (nameLower.startsWith(q)) best = Math.max(best, nameLower === q ? 1000 : 900);
    if (genericLower.startsWith(q)) best = Math.max(best, genericLower === q ? 850 : 800);
    for (const b of d.brandNames) {
      const brandLower = b.toLowerCase();
      if (brandLower.startsWith(q)) best = Math.max(best, brandLower === q ? 700 : 650);
    }

    return best;
  };

  const prefixScored = prefixMatches
    .map(d => ({ d, score: getPrefixScore(d) }))
    .sort((a, b) => (b.score - a.score) || a.d.id.localeCompare(b.d.id));

  // If we already have enough strong prefix hits, skip fuzzy for speed.
  if (prefixScored.length >= 5) {
    return prefixScored.slice(0, 5).map(x => x.d);
  }

  // Fuzzy fallback using Fuse.js (local only).
  const fuzzyResults = fuse.search(q, { limit: 10 });
  const bestById = new Map<string, { d: Drug; score: number }>();

  // Prefix always dominates the combined score.
  for (const { d, score } of prefixScored) {
    bestById.set(d.id, { d, score: 2000 + score });
  }

  for (const r of fuzzyResults) {
    const d = r.item as Drug;
    const s = typeof r.score === 'number' ? r.score : 1;
    const fuzzyScore = Math.max(0, Math.round((1 - s) * 1000)); // higher = better
    const combined = 500 + fuzzyScore;

    const existing = bestById.get(d.id);
    if (!existing || combined > existing.score) {
      bestById.set(d.id, { d, score: combined });
    }
  }

  const results = Array.from(bestById.values())
    .sort((a, b) => (b.score - a.score) || a.d.id.localeCompare(b.d.id))
    .slice(0, 5)
    .map(x => x.d);

  // Store memoized results
  searchCache.set(q, results);
  searchCacheKeys.push(q);
  if (searchCacheKeys.length > 50) {
    const oldest = searchCacheKeys.shift();
    if (oldest) searchCache.delete(oldest);
  }

  return results;
}
