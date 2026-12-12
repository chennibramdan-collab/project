export type Lang = 'ar' | 'fr';

const translations: Record<string, { ar: string; fr: string }> = {
  appName: { ar: 'BinaScan', fr: 'BinaScan' },
  tagline: { ar: 'ذكاء يحمي المباني', fr: "L'intelligence qui protège les bâtiments" },

  // Auth
  login: { ar: 'تسجيل الدخول', fr: 'Connexion' },
  register: { ar: 'إنشاء حساب', fr: "S'inscrire" },
  email: { ar: 'البريد الإلكتروني', fr: 'E-mail' },
  password: { ar: 'كلمة المرور', fr: 'Mot de passe' },
  fullName: { ar: 'الاسم الكامل', fr: 'Nom complet' },
  role: { ar: 'الدور', fr: 'Rôle' },
  language: { ar: 'اللغة', fr: 'Langue' },
  signIn: { ar: 'دخول', fr: 'Se connecter' },
  signUp: { ar: 'إنشاء', fr: "S'inscrire" },
  noAccount: { ar: 'ليس لديك حساب؟', fr: "Pas de compte ?" },
  haveAccount: { ar: 'لديك حساب بالفعل؟', fr: 'Déjà inscrit ?' },
  createAccount: { ar: 'أنشئ حسابك', fr: 'Créer un compte' },
  welcomeBack: { ar: 'مرحباً بعودتك', fr: 'Bon retour' },
  loginError: { ar: 'بيانات الدخول غير صحيحة', fr: 'Identifiants incorrects' },
  registerSuccess: { ar: 'تم إنشاء الحساب بنجاح', fr: 'Compte créé avec succès' },
  logout: { ar: 'تسجيل الخروج', fr: 'Déconnexion' },

  // Roles
  role_particulier: { ar: 'مستخدم خاص', fr: 'Particulier' },
  role_technicien: { ar: 'فني', fr: 'Technicien' },
  role_ingenieur: { ar: 'مهندس', fr: 'Ingénieur' },
  role_gestionnaire: { ar: 'مدير مؤسسة', fr: 'Gestionnaire' },
  role_entreprise: { ar: 'شركة بناء', fr: 'Entreprise' },
  role_admin: { ar: 'مدير النظام', fr: 'Administrateur' },

  // Nav
  dashboard: { ar: 'لوحة التحكم', fr: 'Tableau de bord' },
  buildings: { ar: 'المباني', fr: 'Bâtiments' },
  defects: { ar: 'العيوب', fr: 'Défauts' },
  inspections: { ar: 'المعاينات', fr: 'Inspections' },
  reports: { ar: 'التقارير', fr: 'Rapports' },
  analytics: { ar: 'الإحصائيات', fr: 'Statistiques' },
  profile: { ar: 'الملف الشخصي', fr: 'Profil' },
  settings: { ar: 'الإعدادات', fr: 'Paramètres' },
  users: { ar: 'المستخدمون', fr: 'Utilisateurs' },
  organizations: { ar: 'المؤسسات', fr: 'Organisations' },
  auditLog: { ar: 'سجل العمليات', fr: "Journal d'audit" },
  corrections: { ar: 'التصحيحات', fr: 'Corrections' },
  missions: { ar: 'المهام', fr: 'Missions' },
  categories: { ar: 'التصنيفات', fr: 'Catégories' },

  // Common
  add: { ar: 'إضافة', fr: 'Ajouter' },
  edit: { ar: 'تعديل', fr: 'Modifier' },
  delete: { ar: 'حذف', fr: 'Supprimer' },
  save: { ar: 'حفظ', fr: 'Enregistrer' },
  cancel: { ar: 'إلغاء', fr: 'Annuler' },
  close: { ar: 'إغلاق', fr: 'Fermer' },
  search: { ar: 'بحث', fr: 'Rechercher' },
  filter: { ar: 'تصفية', fr: 'Filtrer' },
  all: { ar: 'الكل', fr: 'Tous' },
  status: { ar: 'الحالة', fr: 'Statut' },
  priority: { ar: 'الأولوية', fr: 'Priorité' },
  location: { ar: 'الموقع', fr: 'Emplacement' },
  description: { ar: 'الوصف', fr: 'Description' },
  date: { ar: 'التاريخ', fr: 'Date' },
  name: { ar: 'الاسم', fr: 'Nom' },
  type: { ar: 'النوع', fr: 'Type' },
  city: { ar: 'المدينة', fr: 'Ville' },
  address: { ar: 'العنوان', fr: 'Adresse' },
  floors: { ar: 'الطوابق', fr: 'Étages' },
  year: { ar: 'سنة البناء', fr: 'Année' },
  actions: { ar: 'إجراءات', fr: 'Actions' },
  view: { ar: 'عرض', fr: 'Voir' },
  none: { ar: 'لا توجد بيانات', fr: 'Aucune donnée' },
  loading: { ar: 'جارٍ التحميل...', fr: 'Chargement...' },
  total: { ar: 'الإجمالي', fr: 'Total' },

  // Priorities
  high: { ar: 'مرتفعة', fr: 'Haute' },
  medium: { ar: 'متوسطة', fr: 'Moyenne' },
  low: { ar: 'منخفضة', fr: 'Basse' },

  // Statuses
  stable: { ar: 'مستقر', fr: 'Stable' },
  monitoring: { ar: 'تحت المتابعة', fr: 'Surveillance' },
  critical: { ar: 'حرج', fr: 'Critique' },
  pending: { ar: 'قيد الانتظار', fr: 'En attente' },
  under_review: { ar: 'قيد المراجعة', fr: 'En révision' },
  assigned: { ar: 'مُسند', fr: 'Assigné' },
  in_progress: { ar: 'قيد التنفيذ', fr: 'En cours' },
  resolved: { ar: 'تم الحل', fr: 'Résolu' },
  rejected: { ar: 'مرفوض', fr: 'Rejeté' },
  completed: { ar: 'مكتمل', fr: 'Terminé' },
  cancelled: { ar: 'ملغى', fr: 'Annulé' },
  draft: { ar: 'مسودة', fr: 'Brouillon' },
  pending_review: { ar: 'بانتظار المراجعة', fr: 'En révision' },
  validated: { ar: 'مُعتمد', fr: 'Validé' },
  signed: { ar: 'مُوقّع', fr: 'Signé' },
  verified: { ar: 'مُتحقق', fr: 'Vérifié' },

  // Buildings
  addBuilding: { ar: 'إضافة مبنى', fr: 'Ajouter un bâtiment' },
  myBuildings: { ar: 'مبانيي', fr: 'Mes bâtiments' },
  buildingType: { ar: 'نوع المبنى', fr: 'Type de bâtiment' },
  noBuildings: { ar: 'لم تقم بإضافة أي مبنى بعد', fr: 'Aucun bâtiment ajouté' },

  // Defects
  declareDefect: { ar: 'تقرير عيب', fr: 'Déclarer un défaut' },
  defectType: { ar: 'نوع العيب', fr: 'Type de défaut' },
  category: { ar: 'التصنيف', fr: 'Catégorie' },
  defectLocation: { ar: 'موقع العيب داخل المبنى', fr: 'Emplacement du défaut' },
  uploadPhoto: { ar: 'رفع صورة', fr: 'Téléverser une photo' },
  aiResult: { ar: 'نتيجة التحليل الآلي', fr: 'Résultat IA' },
  confidence: { ar: 'نسبة الثقة', fr: 'Confiance' },

  // Inspections
  assignInspection: { ar: 'إسناد معاينة', fr: 'Assigner une inspection' },
  scheduledDate: { ar: 'تاريخ الجدولة', fr: 'Date prévue' },
  measurements: { ar: 'القياسات', fr: 'Mesures' },
  observations: { ar: 'الملاحظات', fr: 'Observations' },
  completeInspection: { ar: 'إكمال المعاينة', fr: "Finaliser l'inspection" },

  // Reports
  createReport: { ar: 'إنشاء تقرير', fr: 'Créer un rapport' },
  professionalOpinion: { ar: 'الرأي المهني', fr: 'Avis professionnel' },
  recommendation: { ar: 'التوصية', fr: 'Recommandation' },
  signReport: { ar: 'توقيع التقرير', fr: 'Signer le rapport' },
  reportStatus: { ar: 'حالة التقرير', fr: 'Statut du rapport' },

  // Corrections
  declareCorrection: { ar: 'تقرير تصحيح', fr: 'Déclarer une correction' },
  uploadProof: { ar: 'إرفاق دليل', fr: 'Joindre une preuve' },
  correctionStatus: { ar: 'حالة التصحيح', fr: 'Statut de correction' },

  // Profile
  editProfile: { ar: 'تعديل الملف', fr: 'Modifier le profil' },
  changePassword: { ar: 'تغيير كلمة المرور', fr: 'Changer le mot de passe' },
  newPassword: { ar: 'كلمة المرور الجديدة', fr: 'Nouveau mot de passe' },
  currentPassword: { ar: 'كلمة المرور الحالية', fr: 'Mot de passe actuel' },
  phone: { ar: 'الهاتف', fr: 'Téléphone' },

  // Admin
  manageUsers: { ar: 'إدارة المستخدمين', fr: 'Gérer les utilisateurs' },
  activate: { ar: 'تفعيل', fr: 'Activer' },
  deactivate: { ar: 'إلغاء التفعيل', fr: 'Désactiver' },
  assignRole: { ar: 'تعيين دور', fr: 'Attribuer un rôle' },
  addUser: { ar: 'إضافة مستخدم', fr: 'Ajouter un utilisateur' },

  // Misc
  welcome: { ar: 'مرحباً', fr: 'Bienvenue' },
  overview: { ar: 'نظرة عامة', fr: 'Aperçu' },
  recentDefects: { ar: 'أحدث العيوب', fr: 'Défauts récents' },
  noResults: { ar: 'لا توجد نتائج', fr: 'Aucun résultat' },
  errorOccurred: { ar: 'حدث خطأ', fr: 'Une erreur est survenue' },
  saveSuccess: { ar: 'تم الحفظ بنجاح', fr: 'Enregistré avec succès' },
  confirmDelete: { ar: 'هل أنت متأكد؟', fr: 'Confirmer la suppression ?' },
  backToList: { ar: 'العودة للقائمة', fr: 'Retour à la liste' },

  // AI Analysis
  aiAnalysis: { ar: 'تحليل الذكاء الاصطناعي', fr: 'Analyse IA' },
  aiScan: { ar: 'فحص ذكي', fr: 'Scan IA' },
  uploadBuildingPhoto: { ar: 'ارفع صورة للمبنى', fr: 'Téléverser une photo du bâtiment' },
  analyzePhoto: { ar: 'تحليل الصورة', fr: 'Analyser la photo' },
  analyzing: { ar: 'جارٍ التحليل...', fr: 'Analyse en cours...' },
  aiResults: { ar: 'نتائج التحليل', fr: 'Résultats de l\'analyse' },
  detectedDefects: { ar: 'العيوب المكتشفة', fr: 'Défauts détectés' },
  severity: { ar: 'مستوى الخطورة', fr: 'Gravité' },
  aiSummary: { ar: 'ملخص التحليل', fr: 'Résumé de l\'analyse' },
  aiRecommendation: { ar: 'التوصية', fr: 'Recommandation' },
  noAiResults: { ar: 'لا توجد تحاليل بعد', fr: 'Aucune analyse encore' },
  selectBuilding: { ar: 'اختر المبنى', fr: 'Sélectionner un bâtiment' },
  aiHistory: { ar: 'سجل التحاليل', fr: 'Historique des analyses' },
  critical: { ar: 'حرج', fr: 'Critique' },
  aiFeatureInfo: { ar: 'يرفع المستخدم صورة للمبنى ويقوم المحرك الذكي بتحليلها لاكتشاف العيوب المحتملة مثل التشققات والرطوبة والتشوهات.', fr: 'L\'utilisateur téléverse une photo du bâtiment et le moteur IA l\'analyse pour détecter les défauts potentiels tels que fissures, humidité et déformations.' },
};

export function t(key: string, lang: Lang): string {
  const entry = translations[key];
  if (!entry) return key;
  return entry[lang] || entry.ar;
}

export const roleOptions: { value: string; labelKey: string }[] = [
  { value: 'particulier', labelKey: 'role_particulier' },
  { value: 'technicien', labelKey: 'role_technicien' },
  { value: 'ingenieur', labelKey: 'role_ingenieur' },
  { value: 'gestionnaire', labelKey: 'role_gestionnaire' },
  { value: 'entreprise', labelKey: 'role_entreprise' },
];
