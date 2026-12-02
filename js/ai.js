/* ============================================================
   ReteSicura — ai.js (Triage + On-Device AI)
   Zero dependencies. Decision tree for triage. WebLLM placeholder.
   ============================================================ */

const TRIAGE_I18N = {
  it: {
    lowLevel: '✅ Nessun sintomo critico',
    lowAdvice: 'Nessun sintomo grave rilevato. Continua a monitorare la tua condizione.',
    dangerLevel: '🚨 EMERGENZA — Cerca assistenza immediata',
    symptomNeuro: 'Perdita di coscienza o confusione',
    symptomBleeding: 'Sanguinamento attivo',
    symptomBreathing: 'Difficoltà respiratorie',
    dangerDetected: 'Sintomi critici rilevati:',
    dangerAction: 'AZIONE: Cerca immediatamente assistenza medica. Se possibile, contatta un operatore sanitario vicino via mesh.',
    urgentDehydrationLevel: '⚠️ URGENTE — Reidratazione necessaria',
    urgentDehydrationAdvice:
      'Febbre alta combinata con segni di disidratazione.\n\nAZIONE:\n• Reidratati con soluzioni saline\n• Monitora la febbre ogni 2-4 ore\n• Se la febbre supera 39.5°C o dura più di 24h, cerca assistenza medica\n• Farmaci consigliati (se disponibili): paracetamolo, soluzioni reidratanti orali',
    monitorLevel: '⚠️ ATTENZIONE — Monitoraggio consigliato',
    symptomFever: 'Febbre alta',
    symptomPain: 'Dolore addominale severo',
    symptomDehydration: 'Segni di disidratazione',
    detectedHeader: 'Sintomi rilevati:',
    monitorAction:
      "AZIONE:\n• Riposa e idratati\n• Monitora l'evoluzione dei sintomi\n• Se peggiorano o durano più di 48h, cerca assistenza medica\n• Farmaci consigliati (se disponibili): paracetamolo per febbre/dolore, soluzioni reidratanti",
    ageNote: (age) => `\n• Nota età (${age} anni): soglia di attenzione più bassa, valuta prima un consulto medico.`
  },
  en: {
    lowLevel: '✅ No critical symptoms',
    lowAdvice: 'No severe symptoms detected. Continue monitoring your condition.',
    dangerLevel: '🚨 EMERGENCY — Seek immediate assistance',
    symptomNeuro: 'Loss of consciousness or confusion',
    symptomBleeding: 'Active bleeding',
    symptomBreathing: 'Difficulty breathing',
    dangerDetected: 'Critical symptoms detected:',
    dangerAction: 'ACTION: Seek medical help immediately. If possible, contact a nearby health worker via mesh.',
    urgentDehydrationLevel: '⚠️ URGENT — Rehydration needed',
    urgentDehydrationAdvice:
      'High fever combined with signs of dehydration.\n\nACTION:\n• Rehydrate with oral electrolyte solutions\n• Monitor fever every 2-4 hours\n• If fever exceeds 39.5°C or lasts over 24h, seek medical care\n• Suggested meds (if available): paracetamol, oral rehydration salts',
    monitorLevel: '⚠️ CAUTION — Monitoring recommended',
    symptomFever: 'High fever',
    symptomPain: 'Severe abdominal pain',
    symptomDehydration: 'Signs of dehydration',
    detectedHeader: 'Symptoms detected:',
    monitorAction:
      'ACTION:\n• Rest and stay hydrated\n• Monitor symptom progression\n• If symptoms worsen or last over 48h, seek medical care\n• Suggested meds (if available): paracetamol for fever/pain, oral rehydration',
    ageNote: (age) => `\n• Age note (${age} yrs): lower safety threshold, consider medical advice earlier.`
  },
  ar: {
    lowLevel: '✅ لا توجد أعراض حرجة',
    lowAdvice: 'لم يتم رصد أعراض خطيرة. استمر في متابعة حالتك.',
    dangerLevel: '🚨 طوارئ — اطلب المساعدة فورًا',
    symptomNeuro: 'فقدان الوعي أو تشوش ذهني',
    symptomBleeding: 'نزيف نشط',
    symptomBreathing: 'صعوبة في التنفس',
    dangerDetected: 'الأعراض الحرجة المرصودة:',
    dangerAction: 'الإجراء: اطلب الرعاية الطبية فورًا. تواصل مع مسعف قريب عبر الشبكة إن أمكن.',
    urgentDehydrationLevel: '⚠️ عاجل — يلزم تعويض السوائل',
    urgentDehydrationAdvice:
      'حمى مرتفعة مصحوبة بمؤشرات جفاف.\n\nالإجراء:\n• اشرب محاليل الإماهة الفموية\n• راقب الحرارة كل 2-4 ساعات\n• إذا تجاوزت الحرارة 39.5°م أو استمرت لأكثر من 24 ساعة، اطلب مساعدة طبية\n• أدوية مقترحة (إن توفرت): باراسيتامول، أملاح الإماهة الفموية',
    monitorLevel: '⚠️ تنبيه — يُنصح بالمراقبة',
    symptomFever: 'حمى مرتفعة',
    symptomPain: 'ألم شديد في البطن',
    symptomDehydration: 'مؤشرات جفاف',
    detectedHeader: 'الأعراض المرصودة:',
    monitorAction:
      'الإجراء:\n• ارتح وحافظ على شرب السوائل\n• راقب تطور الأعراض\n• إذا ساءت أو استمرت لأكثر من 48 ساعة، اطلب الرعاية الطبية\n• أدوية مقترحة (إن توفرت): باراسيتامول للحمى/الألم، محاليل إماهة',
    ageNote: (age) => `\n• ملاحظة العمر (${age} سنة): عتبة انتباه أدنى، يُفضّل استشارة طبية مبكرة.`
  },
  uk: {
    lowLevel: '✅ Критичних симптомів немає',
    lowAdvice: 'Тяжких симптомів не виявлено. Продовжуйте стежити за своїм станом.',
    dangerLevel: '🚨 ЕКСТРЕНО — Негайно зверніться по допомогу',
    symptomNeuro: 'Втрата свідомості або сплутаність свідомості',
    symptomBleeding: 'Активна кровотеча',
    symptomBreathing: 'Утруднене дихання',
    dangerDetected: 'Виявлено критичні симптоми:',
    dangerAction: 'ДІЯ: Негайно зверніться до лікаря. За можливості зв’яжіться з медиком поруч через mesh-мережу.',
    urgentDehydrationLevel: '⚠️ ТЕРМІНОВО — Потрібна регідратація',
    urgentDehydrationAdvice:
      'Висока температура разом з ознаками зневоднення.\n\nДІЯ:\n• Пийте регідратаційні розчини\n• Контролюйте температуру кожні 2-4 години\n• Якщо температура перевищує 39.5°C або триває понад 24 год, зверніться по медичну допомогу\n• Рекомендовані засоби (за наявності): парацетамол, регідратаційні розчини',
    monitorLevel: '⚠️ УВАГА — Рекомендоване спостереження',
    symptomFever: 'Висока температура',
    symptomPain: 'Сильний біль у животі',
    symptomDehydration: 'Ознаки зневоднення',
    detectedHeader: 'Виявлені симптоми:',
    monitorAction:
      'ДІЯ:\n• Відпочивайте та пийте достатньо рідини\n• Стежте за зміною симптомів\n• Якщо стан погіршується або триває понад 48 год, зверніться по медичну допомогу\n• Рекомендовані засоби (за наявності): парацетамол при температурі/болю, регідратація',
    ageNote: (age) => `\n• Примітка щодо віку (${age} р.): нижчий поріг безпеки, варто раніше проконсультуватися з лікарем.`
  }
};

export class TriageEngine {
  constructor() {
    this.rules = this._buildRules();
  }

  // Decision tree for symptom-based triage
  _buildRules() {
    return {
      immediate: ['neuro', 'bleeding', 'breathing'],
      urgent: ['fever', 'pain', 'dehydration'],
      monitor: [],
      low: []
    };
  }

  analyze(symptoms = {}, age = 0, lang = 'it') {
    const t = TRIAGE_I18N[lang] || TRIAGE_I18N.it;

    const safeSymptoms = {
      fever: Boolean(symptoms.fever),
      breathing: Boolean(symptoms.breathing),
      pain: Boolean(symptoms.pain),
      dehydration: Boolean(symptoms.dehydration),
      bleeding: Boolean(symptoms.bleeding),
      neuro: Boolean(symptoms.neuro)
    };
    const safeAge = Number.isFinite(Number(age)) ? Math.max(0, Math.min(120, parseInt(age, 10))) : 0;

    let severity = 'low';
    let level = t.lowLevel;
    let advice = t.lowAdvice;

    const activeSymptoms = Object.entries(safeSymptoms)
      .filter(([, value]) => value)
      .map(([key]) => key);

    if (activeSymptoms.length === 0) {
      severity = 'low';
      level = t.lowLevel;
      advice = t.lowAdvice;
    } else if (
      safeSymptoms.neuro ||
      safeSymptoms.bleeding ||
      safeSymptoms.breathing
    ) {
      severity = 'danger';
      level = t.dangerLevel;

      const critical = activeSymptoms.map(s => {
        switch (s) {
          case 'neuro': return t.symptomNeuro;
          case 'bleeding': return t.symptomBleeding;
          case 'breathing': return t.symptomBreathing;
          default: return s;
        }
      });

      advice = `${t.dangerDetected}\n${critical.map(s => '• ' + s).join('\n')}\n\n${t.dangerAction}`;
    } else if (safeSymptoms.fever && safeSymptoms.dehydration) {
      severity = 'warning';
      level = t.urgentDehydrationLevel;
      advice = t.urgentDehydrationAdvice;
    } else {
      severity = 'warning';
      level = t.monitorLevel;

      const symptomsList = activeSymptoms.map(s => {
        switch (s) {
          case 'fever': return t.symptomFever;
          case 'pain': return t.symptomPain;
          case 'dehydration': return t.symptomDehydration;
          default: return s;
        }
      });

      advice = `${t.detectedHeader}\n${symptomsList.map(s => '• ' + s).join('\n')}\n\n${t.monitorAction}`;
    }

    if (safeAge > 0 && (safeAge < 5 || safeAge >= 65) && activeSymptoms.length > 0) {
      advice += t.ageNote(safeAge);
    }

    return {
      id: crypto.randomUUID(),
      severity,
      level,
      advice,
      symptoms: activeSymptoms,
      recommendations: this.getRecommendations(safeSymptoms),
      age: safeAge,
      timestamp: Date.now()
    };
  }

  // Get recommended medications based on symptoms
  getRecommendations(symptoms = {}) {
    const recs = [];

    if (symptoms.fever || symptoms.pain) {
      recs.push({
        name: 'Paracetamolo',
        dosage: '500-1000mg ogni 6-8 ore (max 4g/die)',
        type: 'antifebbrile/antidolorifico'
      });
      recs.push({
        name: 'Ibuprofene',
        dosage: '200-400mg ogni 6-8 ore (max 1.2g/die OTC)',
        type: 'antinfiammatorio/antidolorifico'
      });
    }

    if (symptoms.dehydration) {
      recs.push({
        name: 'Soluzione reidratante orale',
        dosage: 'Piccoli sorsi frequenti (250ml ogni 15-30 min)',
        type: 'reidratante'
      });
    }

    if (symptoms.breathing) {
      recs.push({
        name: 'Nessun farmaco OTC — CONSULTA MEDICO',
        dosage: 'N/A',
        type: 'emergenza'
      });
    }

    return recs;
  }
}

// Placeholder per futura integrazione WebLLM (@mlc-ai/web-llm): triage conversazionale on-device.
// Policy prevista: scelta modello in base a RAM/rete, download su rete idonea con pause/resume
// e cache locale; fallback automatico su TriageEngine per device low-end o errori.
// Fasce indicative: high-end (RAM >= 8GB, WiFi/4G -> es. Phi-3-mini-4k ~2GB),
// mid-range (RAM >= 4GB, 4G -> es. Qwen2-0.5B ~300MB), low-end (RAM < 4GB o 2G/slow-2g -> solo TriageEngine).
export class WebLLMAPI {
  constructor() {
    this.model = null;
    this.loaded = false;
    this.deviceCapacity = this._detectDeviceCapacity();
  }

  /**
   * Rileva le capacità del dispositivo per determinare se l'AI locale è fattibile.
   * @returns {{ram: number, connection: string, isLowEnd: boolean, isHighEnd: boolean}} Capacità rilevate (RAM e tipo di connessione)
   */
  _detectDeviceCapacity() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const effectiveType = connection ? connection.effectiveType : 'unknown'; // 'slow-2g', '2g', '3g', '4g'
    const ram = navigator.deviceMemory || 4; // Fallback a 4GB se non disponibile

    return {
      ram: ram,
      connection: effectiveType,
      isLowEnd: ram < 4 || (effectiveType === '2g' || effectiveType === 'slow-2g'),
      isHighEnd: ram >= 8 && (effectiveType === '4g' || effectiveType === 'wifi')
    };
  }

  /**
   * Verifica se il device può supportare il download e l'esecuzione di un modello AI.
   * @returns {boolean} True se il device è idoneo per l'AI locale
   */
  isDeviceCapable() {
    // Se il device è "low-end" (RAM < 4GB o rete 2G/slow-2g), sconsigliamo l'AI
    return !this.deviceCapacity.isLowEnd;
  }

  /**
   * Carica il modello LLM locale via WebLLM.
   * Attualmente ritorna sempre false: l'app usa TriageEngine classico.
   * @param {string} [modelName='Phi-3-mini-4k-instruct'] - Identificativo modello MLC
   * @returns {Promise<boolean>} true se il modello è pronto all'uso
   */
  async loadModel(modelName = 'Phi-3-mini-4k-instruct') {
    if (!this.isDeviceCapable()) {
      console.warn(`Device non idoneo per AI locale (RAM: ${this.deviceCapacity.ram}GB, Conn: ${this.deviceCapacity.connection}). Uso fallback decisionale.`);
      return false;
    }

    console.log(`Modello WebLLM: ${modelName} (placeholder — da implementare con @mlc-ai/web-llm)`);
    this.loaded = false;
    return this.loaded;
  }

  /**
   * Invia un prompt al modello locale.
   * @returns {Promise<string>} Risposta testuale o messaggio di fallback
   */
  async chat() {
    if (!this.loaded) {
      return 'AI on-device non disponibile. Usa il motore decisionale integrato.';
    }
    return 'AI non caricata. (Richiede WebLLM)';
  }
}