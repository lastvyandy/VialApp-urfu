import { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext(null);

const CATEGORY_EN_MAP = {
  'Todas': 'All Categories',
  'Errores': 'Mistakes',
  'Mixto': 'Mixed (Full Exam)',
  'Express (10 Preguntas)': 'Express (10 Questions)',
  'Normas y Señalización del Tránsito': 'Traffic Rules & Signs',
  'Funcionamiento y Mantenimiento del Vehículo': 'Vehicle Mechanics & Maintenance',
  'La Persona en el Tránsito y Convivencia Vial': 'Road Safety & Coexistence',
  'Siniestros de Tránsito, Factores de Riesgo y Primeros Auxilios': 'Accidents, Risk Factors & First Aid',
  'Conducción Eficiente y Medio Ambiente': 'Eco-Driving & Environment',
  'Otros Temas del Tránsito': 'Other Traffic Topics',
  'Seguridad Vial y Elementos de Protección Personal': 'Road safety',
  'Técnicas de Conducción y Control del Vehículo': 'Driving techniques',
  'Usuarios Vulnerables en la Vía': 'Vulnerable road users',
  'Seguridad vial': 'Road Safety',
  'Conducción segura': 'Safe Driving',
  'Mecánica del vehículo': 'Vehicle Mechanics',
  'Elementos de seguridad': 'Safety Elements',
  'Normas de circulación': 'Traffic Regulations',
  'Física aplicada a la conducción': 'Driving Physics',
  'Conducción en condiciones difíciles': 'Adverse Conditions',
  'Factores humanos': 'Human Factors',
  'Convivencia vial': 'Road Coexistence',
  'Conducción sostenible': 'Sustainable Driving',
};

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('vialapp_lang') || 'en');

  useEffect(() => { document.documentElement.lang = lang === 'es' ? 'es-CL' : 'en'; }, [lang]);

  const setLang = (newLang) => {
    localStorage.setItem('vialapp_lang', newLang);
    setLangState(newLang);
  };

  const toggleLang = () => {
    setLang(lang === 'es' ? 'en' : 'es');
  };

  const tr = (esText, enText) => (lang === 'en' ? enText : esText);

  const trCategory = (cat) => {
    if (!cat) return '';
    if (lang === 'es') return cat;
    return CATEGORY_EN_MAP[cat] || cat;
  };

  const trLicense = (lic) => {
    if (!lic) return '';
    if (lang === 'es') return lic;
    return String(lic).replace(/Clase/g, 'Class');
  };

  const trExamName = (name) => {
    if (!name) return '';
    if (lang === 'es') return name;
    if (name.startsWith('Práctica - ')) {
      const category = name.slice('Práctica - '.length).replace(/ - Clase [BC]$/, '');
      return `Practice - ${trCategory(category)} - ${name.endsWith('Clase C') ? 'Class C' : 'Class B'}`;
    }
    const topicExam = /^(Catálogo - )?Ensayo #(\d+) - (.+) - Clase ([BC])$/.exec(name);
    if (topicExam) return `Mock Exam #${topicExam[2]} - ${trCategory(topicExam[3])} - Class ${topicExam[4]}`;
    return String(name)
      .replace(/Ensayo(?: Oficial)?/, 'Mock Exam')
      .replace('Simulacro Express', 'Express Mock Exam')
      .replace('Clase', 'Class');
  };

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, toggleLang, tr, trCategory, trLicense, trExamName }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
