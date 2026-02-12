
import React, { useState, useMemo, useRef, useEffect, useCallback, useDeferredValue } from 'react';
import { 
  Trophy, Search, Clock, AlertCircle, Users, X, Crown, Calendar, 
  ChevronDown, RefreshCw, LayoutDashboard, TrendingUp, 
  MapPinned, HardHat, Briefcase, FileDown, CheckCircle2, ListFilter,
  ArrowRight, Filter, Loader2, MousePointerClick, Info,
  FilterX, User, ChevronRight, Medal, BookOpen, CheckSquare, Upload,
  Target, Rocket, ShieldCheck, Sun, Moon
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Legend, Cell
} from 'recharts';
import html2canvas from 'html2canvas';

import Logo from './components/Logo';
import { TrainingRecord, TrainingStats, AppTab } from './types';
import { parseTrainingExcel } from './utils/excelParser';
import { exportToPDF } from './utils/pdfExporter';

const REMOTE_SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTayAK3hhUCUBGlaQcddadwHRAZyNnlmMCp32wuwz7kNtlrO-XCvtHhcPxy9zEFNQ/pub?output=xlsx";

const MONTHS_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const isSesmtCourse = (courseName: string): boolean => {
  const name = courseName.toUpperCase();
  return name.includes('NR') || name.includes('RAC');
};

const getCourseHours = (courseName: string) => {
  const name = courseName.toUpperCase();
  if (name.includes('NR-10')) return 40;
  if (name.includes('NR-35')) return 8;
  if (name.includes('NR-33')) return 16;
  if (name.includes('NR-12')) return 12;
  return 8;
};

const parseDate = (dateStr: string | undefined): Date | null => {
  if (!dateStr) return null;
  const parts = dateStr.split('/');
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    const date = new Date(y, m, d);
    return isNaN(date.getTime()) ? null : date;
  }
  return null;
};

const getSnapshotStatus = (expiryDate: Date | null, referenceDate: Date): 'valid' | 'expiring' | 'expired' | 'na' => {
  if (!expiryDate) return 'na';
  const ref = new Date(referenceDate);
  ref.setHours(0,0,0,0);
  const expiry = new Date(expiryDate);
  expiry.setHours(0,0,0,0);
  const diffTime = expiry.getTime() - ref.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 60) return 'expiring';
  return 'valid';
};

const normalizarNome = (nome: string) => {
  return nome?.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

const NominalDetailSection = React.memo(({ groupedData, onAudit, onStudentClick, selectedCourseFilter, theme }: { groupedData: any, onAudit: (name: string) => void, onStudentClick: (name: string) => void, selectedCourseFilter: string | null, theme: 'light' | 'dark' }) => {
  const statusLabel = (s: string) => {
    const labels: Record<string, string> = { valid: 'Ativo', expiring: 'Reciclagem', expired: 'Vencido', na: 'Pendente' };
    return labels[s] || s.toUpperCase();
  };

  const statusColor = (s: string) => s === 'valid' ? 'bg-emerald-600' : s === 'expiring' ? 'bg-amber-600' : s === 'expired' ? 'bg-red-600' : 'bg-slate-500';

  const filteredGroupedData = useMemo(() => {
    if (!selectedCourseFilter) return groupedData;
    const newGrouped: any = {};
    const filterUpper = selectedCourseFilter.toUpperCase();

    Object.entries(groupedData).forEach(([category, sites]: [string, any]) => {
      Object.entries(sites).forEach(([site, statuses]: [string, any]) => {
        Object.entries(statuses).forEach(([status, courses]: [string, any]) => {
          if (courses[filterUpper]) {
            if (!newGrouped[category]) newGrouped[category] = {};
            if (!newGrouped[category][site]) newGrouped[category][site] = {};
            if (!newGrouped[category][site][status]) newGrouped[category][site][status] = {};
            newGrouped[category][site][status][filterUpper] = courses[filterUpper];
          }
        });
      });
    });
    return newGrouped;
  }, [groupedData, selectedCourseFilter]);

  if (Object.keys(filteredGroupedData).length === 0) {
    return (
      <div className={`p-20 text-center border-4 border-dashed rounded-[3rem] mt-16 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}>
        <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <p className="text-slate-400 font-black uppercase tracking-widest text-xs">Nenhum registro nominal encontrado para este filtro.</p>
      </div>
    );
  }

  return (
    <div className="space-y-12 mt-16 animate-in">
      <div className="flex items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className={`h-10 w-2 rounded-full ${theme === 'dark' ? 'bg-white' : 'bg-slate-900'}`}></div>
          <div>
            <h3 className={`text-3xl font-black uppercase tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Matriz de Participantes</h3>
            <p className="text-[12px] font-black text-slate-500 uppercase tracking-[0.3em]">Auditoria Nominal Direta por Unidade</p>
          </div>
        </div>
        {selectedCourseFilter && (
          <div className={`px-6 py-2 border-2 rounded-2xl flex items-center gap-3 ${theme === 'dark' ? 'bg-blue-900/30 border-blue-500/50' : 'bg-blue-50 border-blue-200'}`}>
             <Filter className="w-4 h-4 text-blue-500" />
             <span className={`text-[10px] font-black uppercase ${theme === 'dark' ? 'text-blue-200' : 'text-blue-800'}`}>Filtrando por: {selectedCourseFilter}</span>
          </div>
        )}
      </div>
      
      {Object.entries(filteredGroupedData).map(([category, sites]: [string, any]) => (
        <div key={category} className="space-y-12">
          {Object.entries(sites).map(([site, statuses]: [string, any]) => (
            <div key={site} className={`rounded-[2rem] shadow-2xl border overflow-hidden ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className={`${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-900'} px-8 py-5 flex justify-between items-center`}>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Unidade Operacional</span>
                  <span className="text-base font-black text-white uppercase tracking-tight">{site} — {category}</span>
                </div>
                <span className="bg-white/10 px-4 py-1.5 rounded-xl text-[10px] font-black text-white uppercase tracking-[0.2em] backdrop-blur-lg border border-white/20">Snapshot Ativo</span>
              </div>
              
              <div className="p-8 space-y-10">
                {Object.entries(statuses).map(([status, courses]: [string, any]) => (
                  <div key={status} className="space-y-6">
                    <div className="flex items-center gap-4">
                      <span className={`px-5 py-1.5 rounded-xl text-[11px] font-black uppercase text-white ${statusColor(status)} shadow-lg border-2 border-white/20`}>
                        {statusLabel(status)}
                      </span>
                      <div className={`h-1 flex-1 rounded-full shadow-inner ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}></div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {Object.entries(courses).map(([courseName, students]: [string, any]) => (
                        <div key={courseName} className={`group p-5 rounded-[1.5rem] border transition-all duration-300 shadow-sm hover:shadow-xl ${theme === 'dark' ? 'bg-slate-800/50 border-transparent hover:border-slate-600 hover:bg-slate-800' : 'bg-slate-50 border-transparent hover:border-slate-300 hover:bg-white'}`}>
                          <div className="flex justify-between items-start mb-4">
                            <div className="cursor-pointer flex-1" onClick={() => onAudit(courseName)}>
                              <h4 className={`text-[11px] font-black uppercase leading-tight tracking-tight group-hover:text-blue-500 transition-colors ${theme === 'dark' ? 'text-slate-200' : 'text-slate-900'}`}>{courseName}</h4>
                              <p className="text-[10px] text-slate-400 font-black uppercase mt-1.5 tracking-widest">{students.length} Colaboradores</p>
                            </div>
                            <button 
                              onClick={() => onAudit(courseName)}
                              className={`p-2 rounded-xl transition-all shadow-md active:scale-90 ${theme === 'dark' ? 'bg-slate-700 text-slate-400 hover:text-white' : 'bg-white text-slate-400 hover:text-slate-900'}`}
                            >
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {students.slice(0, 15).map((std: string, idx: number) => (
                              <button 
                                key={idx} 
                                onClick={() => onStudentClick(std)}
                                className={`text-[10px] border px-3 py-1 rounded-xl uppercase font-black shadow-sm transition-all active:scale-95 ${theme === 'dark' ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white hover:border-slate-500' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-400'}`}
                              >
                                {std.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
});

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('ranking');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isGestaoLoading, setIsGestaoLoading] = useState(false);
  const [trainings, setTrainings] = useState<TrainingRecord[]>([]);
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [selectedSites, setSelectedSites] = useState<Set<string>>(new Set());
  const [selectedCourses, setSelectedCourses] = useState<Set<string>>(new Set());
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set(['valid', 'expiring', 'expired', 'na']));
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState<TrainingStats | null>(null);
  const [selectedCourseAudit, setSelectedCourseAudit] = useState<string | null>(null);
  const [isSiteDropdownOpen, setIsSiteDropdownOpen] = useState(false);
  const [isCourseDropdownOpen, setIsCourseDropdownOpen] = useState(false);
  const [impactCategoryTab, setImpactCategoryTab] = useState<'ESPECÍFICO' | 'SESMT'>('ESPECÍFICO');
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTab === 'gestao') {
      setIsGestaoLoading(true);
      const timer = setTimeout(() => {
        setIsGestaoLoading(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const fetchRemoteData = useCallback(async () => {
    setIsLoading(true);
    setProgress(10);
    try {
      const response = await fetch(REMOTE_SHEET_URL);
      if (!response.ok) throw new Error("Erro ao acessar banco de dados");
      const buffer = await response.arrayBuffer();
      const data = await parseTrainingExcel(buffer, (p) => setProgress(Math.min(99, 20 + p * 0.8)));
      setTrainings(data);
      setProgress(100);
      setTimeout(() => { setIsLoading(false); setProgress(0); }, 500);
    } catch (err) {
      console.error(err);
      setIsLoading(false);
      setProgress(0);
    }
  }, []);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setProgress(10);
    try {
      const data = await parseTrainingExcel(file, (p) => setProgress(Math.min(99, 20 + p * 0.8)));
      setTrainings(data);
      setProgress(100);
      setTimeout(() => { 
        setIsLoading(false); 
        setProgress(0); 
        if (fileInputRef.current) fileInputRef.current.value = '';
      }, 500);
    } catch (err) {
      console.error("Erro ao processar arquivo:", err);
      setIsLoading(false);
      setProgress(0);
      alert("Erro ao processar o arquivo Excel. Verifique o formato e tente novamente.");
    }
  };

  useEffect(() => { fetchRemoteData(); }, [fetchRemoteData]);

  const referenceDate = useMemo(() => {
    const today = new Date();
    const year = selectedYears[0] ? parseInt(selectedYears[0]) : today.getFullYear();
    const month = selectedMonths[0] ? parseInt(selectedMonths[0]) - 1 : today.getMonth();
    if (year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth())) {
      return new Date(year, month + 1, 0);
    }
    if (year === today.getFullYear() && month === today.getMonth()) return today;
    return new Date(year, month + 1, 0);
  }, [selectedYears, selectedMonths]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    trainings.forEach(t => {
      const sd = parseDate(t.startDate || t.date);
      if (sd) years.add(sd.getFullYear().toString());
    });
    years.add("2025");
    years.add("2026");
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [trainings]);

  const availableSites = useMemo(() => {
    const sites = new Set<string>();
    trainings.forEach(t => { if (t.site) sites.add(t.site.toUpperCase()); });
    return Array.from(sites).sort();
  }, [trainings]);

  const availableCourses = useMemo(() => {
    const courses = new Set<string>();
    trainings.forEach(t => { if (t.courseName) courses.add(t.courseName.toUpperCase()); });
    return Array.from(courses).sort();
  }, [trainings]);

  const baseFilteredTrainings = useMemo(() => {
    return (trainings || []).filter(row => {
      if (selectedSites.size > 0 && !selectedSites.has(row.site.toUpperCase())) return false;
      if (selectedCourses.size > 0 && !selectedCourses.has(row.courseName.toUpperCase())) return false;
      if (deferredSearchQuery && !row.studentName.toLowerCase().includes(deferredSearchQuery.toLowerCase()) && !row.cpf?.includes(deferredSearchQuery)) return false;
      return true;
    });
  }, [trainings, selectedSites, selectedCourses, deferredSearchQuery]);

  const allStudentStatsLookup = useMemo(() => {
    const lookup: Record<string, TrainingStats> = {};
    baseFilteredTrainings.forEach(row => {
      const nameKey = normalizarNome(row.studentName);
      if (!lookup[nameKey]) {
        lookup[nameKey] = { name: row.studentName, count: 0, totalHours: 0, courses: [], sites: [], cpf: row.cpf, role: row.role };
      }
      const status = getSnapshotStatus(parseDate(row.date), referenceDate);
      const stat = lookup[nameKey];
      if (status === 'valid' || status === 'expiring') {
        stat.count++;
        stat.totalHours += getCourseHours(row.courseName);
      }
      if (!stat.sites.includes(row.site)) stat.sites.push(row.site);
      stat.courses.push({ name: row.courseName, hours: getCourseHours(row.courseName), date: row.date, validity: 'N/A', expiryDate: parseDate(row.date), status });
    });
    return lookup;
  }, [baseFilteredTrainings, referenceDate]);

  const rankingStats = useMemo(() => {
    const statsMap: Record<string, TrainingStats> = {};
    const yearFilter = selectedYears[0];
    const monthFilter = selectedMonths[0];

    baseFilteredTrainings.forEach(row => {
      const completionDate = parseDate(row.startDate || row.date);
      if (!completionDate) return;
      
      const inYear = !yearFilter || completionDate.getFullYear().toString() === yearFilter;
      const inMonth = !monthFilter || (completionDate.getMonth() + 1).toString() === monthFilter;

      if (inYear && inMonth) {
        const nameKey = normalizarNome(row.studentName);
        if (!statsMap[nameKey]) {
          statsMap[nameKey] = { name: row.studentName, count: 0, totalHours: 0, courses: [], sites: [], cpf: row.cpf, role: row.role };
        }
        
        const stat = statsMap[nameKey];
        stat.count++;
        stat.totalHours += getCourseHours(row.courseName);
        if (!stat.sites.includes(row.site)) stat.sites.push(row.site);
        stat.courses.push({ 
          name: row.courseName, 
          hours: getCourseHours(row.courseName), 
          date: row.date, 
          validity: 'N/A', 
          expiryDate: parseDate(row.date), 
          status: getSnapshotStatus(parseDate(row.date), referenceDate) 
        });
      }
    });

    return Object.values(statsMap).filter(s => s.count > 0).sort((a, b) => b.totalHours - a.totalHours);
  }, [baseFilteredTrainings, selectedYears, selectedMonths, referenceDate]);

  const managementData = useMemo(() => {
    const selectedYearStr = selectedYears[0] || new Date().getFullYear().toString();
    const selectedYear = parseInt(selectedYearStr);
    const selectedMonth = selectedMonths[0] ? parseInt(selectedMonths[0]) : null;

    const studentsThisYear = new Set<string>();
    const studentsPastYears = new Set<string>();
    const uniqueTrainingsSet = new Set<string>();
    let valid = 0, expiring = 0, expired = 0, na = 0;
    const groupedNominal: any = {};

    baseFilteredTrainings.forEach(t => {
      const trainingDate = parseDate(t.startDate || t.date);
      const tYear = trainingDate?.getFullYear();
      const tMonth = trainingDate ? trainingDate.getMonth() + 1 : null;
      const isInPeriod = (tYear?.toString() === selectedYearStr) && (!selectedMonth || tMonth === selectedMonth);
      const status = getSnapshotStatus(parseDate(t.date), referenceDate);
      if (!selectedStatuses.has(status)) return;
      
      if (trainingDate) {
        if (tYear === selectedYear) studentsThisYear.add(normalizarNome(t.studentName));
        else if (tYear && tYear < selectedYear) studentsPastYears.add(normalizarNome(t.studentName));
      }

      uniqueTrainingsSet.add(t.courseName.toUpperCase());
      
      if (selectedMonths.length > 0 || selectedYears.length > 0) {
        if (isInPeriod) valid++;
        else if (status === 'expiring') expiring++;
        else if (status === 'expired') expired++;
        else na++;
      } else {
        if (status === 'valid') valid++;
        else if (status === 'expiring') expiring++;
        else if (status === 'expired') expired++;
        else na++;
      }

      const category = isSesmtCourse(t.courseName) ? 'SESMT' : 'ESPECÍFICO';
      const site = t.site.toUpperCase();
      const course = t.courseName.toUpperCase();
      if (!groupedNominal[category]) groupedNominal[category] = {};
      if (!groupedNominal[category][site]) groupedNominal[category][site] = {};
      if (!groupedNominal[category][site][status]) groupedNominal[category][site][status] = {};
      if (!groupedNominal[category][site][status][course]) groupedNominal[category][site][status][course] = [];
      const normalizedS = normalizarNome(t.studentName);
      if (!groupedNominal[category][site][status][course].includes(normalizedS)) {
        groupedNominal[category][site][status][course].push(normalizedS);
      }
    });

    return { 
      selectedYear,
      studentsThisYearCount: studentsThisYear.size, 
      studentsPastYearsCount: studentsPastYears.size,
      uniqueTrainings: uniqueTrainingsSet.size, 
      totalTrainings: valid + expiring + expired + na, 
      valid, expiring, expired, na, 
      groupedNominal 
    };
  }, [baseFilteredTrainings, referenceDate, selectedStatuses, selectedYears, selectedMonths]);

  const auditImpactData = useMemo(() => {
    const courseStats: Record<string, any> = {};
    const relevantCrs = selectedCourses.size > 0 ? Array.from(selectedCourses) : availableCourses;

    relevantCrs.forEach(crs => {
      if ((isSesmtCourse(crs) ? 'SESMT' : 'ESPECÍFICO') !== impactCategoryTab) return;
      courseStats[crs] = { name: crs, expired: 0, na: 0, expiring: 0, valid: 0, total: 0 };
    });

    baseFilteredTrainings.forEach(item => {
      const type = item.courseName.trim().toUpperCase();
      if (!courseStats[type]) return;
      const status = getSnapshotStatus(parseDate(item.date), referenceDate);
      if (selectedStatuses.has(status)) {
        courseStats[type][status]++;
        courseStats[type].total++;
      }
    });

    return Object.values(courseStats).sort((a: any, b: any) => b.total - a.total);
  }, [baseFilteredTrainings, impactCategoryTab, referenceDate, selectedStatuses, selectedCourses, availableCourses]);

  const courseAuditModalData = useMemo(() => {
    if (!selectedCourseAudit) return null;
    const stats: Record<string, string[]> = { valid: [], expiring: [], expired: [], na: [] };
    baseFilteredTrainings.forEach(t => {
      if (t.courseName.toUpperCase() === selectedCourseAudit.toUpperCase()) {
        const status = getSnapshotStatus(parseDate(t.date), referenceDate);
        if (stats[status] && !stats[status].includes(t.studentName)) {
          stats[status].push(t.studentName);
        }
      }
    });
    return stats;
  }, [selectedCourseAudit, baseFilteredTrainings, referenceDate]);

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      let chartImage = "";
      const chartElement = chartContainerRef.current;
      if (chartElement) {
        const canvas = await html2canvas(chartElement, {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff'
        });
        chartImage = canvas.toDataURL('image/png');
      }

      await exportToPDF({
        title: "Relatório de Matriz de Treinamentos",
        year: selectedYears[0] || new Date().getFullYear().toString(),
        monthLabel: selectedMonths[0] ? MONTHS_NAMES[parseInt(selectedMonths[0]) - 1] : "Anual",
        unitLabel: selectedSites.size === 0 ? "GERAL" : Array.from(selectedSites).join(', '),
        headers: ["Status", "Treinamento", "Colaborador"],
        rows: [],
        groupedData: managementData.groupedNominal,
        fileName: `OMG_Relatorio_Treinamentos_${new Date().getTime()}`,
        chartImages: chartImage ? [chartImage] : [],
        stats: {
          totalTrainings: managementData.totalTrainings,
          totalStudents: managementData.studentsThisYearCount + managementData.studentsPastYearsCount,
          uniqueTrainings: managementData.uniqueTrainings
        }
      });
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const toggleFilter = (set: Set<string>, val: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(val)) next.delete(val); else next.add(val);
    setter(next);
  };

  const handleChartClick = (data: any) => {
    if (data && data.activeLabel) {
      const courseName = data.activeLabel;
      setSelectedCourseFilter(prev => prev === courseName ? null : courseName);
    }
  };

  const handleStudentDetailClick = useCallback((name: string) => {
    const nameKey = normalizarNome(name);
    const stats = allStudentStatsLookup[nameKey];
    if (stats) setSelectedStudent(stats);
  }, [allStudentStatsLookup]);

  const statusColor = (s: string) => s === 'valid' ? 'bg-emerald-600' : s === 'expiring' ? 'bg-amber-600' : s === 'expired' ? 'bg-red-600' : 'bg-slate-500';
  const statusLabel = (s: string) => {
    const labels: Record<string, string> = { valid: 'Ativo', expiring: 'Reciclagem', expired: 'Vencido', na: 'Pendente' };
    return labels[s] || s.toUpperCase();
  };

  const renderBarWithHighlight = (dataKey: string, color: string, name: string) => {
    if (!selectedStatuses.has(dataKey)) return null;
    return (
      <Bar dataKey={dataKey} stackId="a" fill={color} name={name} radius={[2, 2, 2, 2]} isAnimationActive={false}>
        {auditImpactData.map((entry, index) => (
          <Cell 
            key={`cell-${index}`} 
            opacity={selectedCourseFilter ? (entry.name === selectedCourseFilter ? 1 : 0.2) : 1}
            stroke={selectedCourseFilter === entry.name ? '#2563eb' : 'none'}
            strokeWidth={2}
          />
        ))}
        <LabelList 
          dataKey={dataKey} 
          position="center" 
          fill="#fff" 
          style={{ fontSize: 9, fontWeight: 900, pointerEvents: 'none' }} 
          formatter={(v: number) => {
            if (v <= 0) return '';
            if (selectedCourseFilter) {
               const currentEntry = auditImpactData.find(d => d[dataKey] === v && d.name === selectedCourseFilter);
               return currentEntry ? v : '';
            }
            return v;
          }} 
        />
      </Bar>
    );
  };

  return (
    <div className={`min-h-screen flex flex-col font-['Inter'] selection:bg-blue-500 selection:text-white transition-colors duration-700 ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-[#F1F5F9] text-slate-900'}`}>
      <input type="file" accept=".xlsx, .xls, .csv" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />

      {isLoading && (
        <div className={`fixed inset-0 z-[1000] flex flex-col items-center justify-center backdrop-blur-2xl transition-all ${theme === 'dark' ? 'bg-slate-950/95' : 'bg-white/95'}`}>
          <div className="w-full max-w-sm p-14 text-center">
            <Logo className="h-14 w-auto mx-auto mb-8 animate-pulse" />
            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Processando Inteligência...</span>
                <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{Math.round(progress)}%</span>
              </div>
              <div className={`h-2 w-full rounded-full overflow-hidden border ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                <div className="h-full bg-blue-600 transition-all duration-300 ease-out" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <header className={`sticky top-0 z-50 backdrop-blur-2xl border-b px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl transition-all ${theme === 'dark' ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-300/80'}`}>
        <Logo className="h-9" />
        <div className={`flex items-center gap-2 p-1 rounded-2xl border shadow-inner ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
          <button onClick={() => setActiveTab('ranking')} className={`flex items-center gap-2 px-8 py-3 rounded-xl text-xs font-black uppercase tracking-tight transition-all active:scale-95 ${activeTab === 'ranking' ? (theme === 'dark' ? 'bg-slate-700 text-white shadow-lg ring-1 ring-slate-600' : 'bg-white text-slate-900 shadow-lg ring-1 ring-slate-200') : 'text-slate-500 hover:text-slate-300'}`}>
            <Trophy className="w-4 h-4" /> Ranking
          </button>
          <button onClick={() => setActiveTab('gestao')} className={`flex items-center gap-2 px-8 py-3 rounded-xl text-xs font-black uppercase tracking-tight transition-all active:scale-95 ${activeTab === 'gestao' ? (theme === 'dark' ? 'bg-slate-700 text-white shadow-lg ring-1 ring-slate-600' : 'bg-white text-slate-900 shadow-lg ring-1 ring-slate-200') : 'text-slate-500 hover:text-slate-300'}`}>
            <LayoutDashboard className="w-4 h-4" /> Gestão
          </button>
        </div>
        <div className="flex items-center gap-3">
           <button onClick={toggleTheme} className={`p-3 rounded-xl transition-all shadow-md active:scale-90 border ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-400 hover:text-slate-900'}`}>
             {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
           </button>
           <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[11px] font-black uppercase shadow-lg hover:bg-blue-700 transition-all active:scale-95 border border-white/10">
             <Upload className="w-4 h-4" /> Carregar Excel
           </button>
           <button onClick={fetchRemoteData} className={`p-3 rounded-xl transition-all active:rotate-180 duration-700 shadow-md border ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-400 hover:text-slate-900'}`} title="Sincronizar">
             <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
           </button>
        </div>
      </header>

      <main className="flex-1 p-6 sm:p-8 lg:p-12 space-y-12 max-w-[1700px] mx-auto w-full">
        {/* Filtros Principais */}
        <section className={`rounded-[2.5rem] p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 shadow-2xl border transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="lg:col-span-3 space-y-3">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Ciclo de Performance</label>
            <div className="flex gap-4">
              <select className={`flex-1 border-2 rounded-[1rem] px-4 py-2.5 text-xs font-black outline-none focus:ring-4 shadow-sm appearance-none cursor-pointer transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white focus:ring-slate-700' : 'bg-slate-50 border-slate-200 focus:ring-slate-100'}`} value={selectedMonths[0] || ''} onChange={(e) => { setSelectedMonths(e.target.value ? [e.target.value] : []); setSelectedCourseFilter(null); }}>
                <option value="">Anual</option>
                {MONTHS_NAMES.map((m, i) => <option key={i+1} value={(i+1).toString()}>{m}</option>)}
              </select>
              <select className={`flex-1 border-2 rounded-[1rem] px-4 py-2.5 text-xs font-black outline-none focus:ring-4 shadow-sm appearance-none cursor-pointer transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white focus:ring-slate-700' : 'bg-slate-50 border-slate-200 focus:ring-slate-100'}`} value={selectedYears[0] || ''} onChange={(e) => { setSelectedYears(e.target.value ? [e.target.value] : []); setSelectedCourseFilter(null); }}>
                <option value="">Todos Anos</option>
                {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3 relative">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Localidade / Site</label>
            <button onClick={() => { setIsSiteDropdownOpen(!isSiteDropdownOpen); setIsCourseDropdownOpen(false); }} className={`w-full border-2 rounded-[1rem] px-6 py-2.5 text-xs font-black flex justify-between items-center shadow-sm transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
              <span className="truncate">{selectedSites.size === 0 ? "Todas Unidades" : `${selectedSites.size} Selecionadas`}</span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isSiteDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {isSiteDropdownOpen && (
              <div className={`absolute z-[100] mt-4 border-2 rounded-[1.5rem] p-4 shadow-2xl max-h-80 overflow-y-auto w-full animate-in custom-scrollbar ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                {availableSites.map(site => (
                  <label key={site} className={`flex items-center gap-4 px-4 py-2.5 rounded-[0.8rem] cursor-pointer transition-all group ${theme === 'dark' ? 'hover:bg-slate-700' : 'hover:bg-slate-50'}`}>
                    <input type="checkbox" checked={selectedSites.has(site)} onChange={() => toggleFilter(selectedSites, site, setSelectedSites)} className="w-4 h-4 rounded-lg border-2 border-slate-300 text-blue-600" />
                    <span className={`text-[11px] font-black uppercase transition-all ${theme === 'dark' ? 'text-slate-400 group-hover:text-white' : 'text-slate-500 group-hover:text-slate-900'}`}>{site}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-3 relative">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Filtro de Treinamento</label>
            <button onClick={() => { setIsCourseDropdownOpen(!isCourseDropdownOpen); setIsSiteDropdownOpen(false); }} className={`w-full border-2 rounded-[1rem] px-6 py-2.5 text-xs font-black flex justify-between items-center shadow-sm transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
              <div className="flex items-center gap-2 truncate">
                <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{selectedCourses.size === 0 ? "Todos Cursos" : `${selectedCourses.size} Selecionados`}</span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isCourseDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {isCourseDropdownOpen && (
              <div className={`absolute z-[100] mt-4 border-2 rounded-[1.5rem] p-4 shadow-2xl max-h-80 overflow-y-auto w-full animate-in custom-scrollbar ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                {availableCourses.map(course => (
                  <label key={course} className={`flex items-center gap-4 px-4 py-2.5 rounded-[0.8rem] cursor-pointer transition-all group ${theme === 'dark' ? 'hover:bg-slate-700' : 'hover:bg-slate-50'}`}>
                    <input type="checkbox" checked={selectedCourses.has(course)} onChange={() => toggleFilter(selectedCourses, course, setSelectedCourses)} className="w-4 h-4 rounded-lg border-2 border-slate-300 text-blue-600" />
                    <span className={`text-[10px] font-black uppercase transition-all ${theme === 'dark' ? 'text-slate-400 group-hover:text-white' : 'text-slate-500 group-hover:text-slate-900'}`}>{course}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-3">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Busca Rápida</label>
            <div className="relative group">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
              <input type="text" placeholder="Nome ou CPF..." className={`w-full border-2 rounded-[1rem] pl-14 pr-6 py-2.5 text-xs font-black uppercase outline-none focus:ring-4 shadow-sm transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white focus:ring-slate-700 placeholder-slate-600' : 'bg-slate-50 border-slate-200 focus:ring-slate-100 placeholder-slate-400'}`} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>
          </div>
        </section>

        {activeTab === 'ranking' && (
          <div className="space-y-12 animate-in duration-700">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-end">
              {/* Silver */}
              {rankingStats[1] && (
                <div onClick={() => handleStudentDetailClick(rankingStats[1].name)} className={`order-2 md:order-1 rounded-[3rem] p-8 border shadow-xl flex flex-col items-center gap-4 group cursor-pointer hover:scale-[1.02] transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                  <div className="relative">
                    <div className={`w-24 h-24 rounded-3xl flex items-center justify-center border-4 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-600' : 'bg-slate-100 border-slate-200 text-slate-300'}`}><User className="w-12 h-12" /></div>
                    <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center border-4 border-white shadow-lg"><Medal className="w-5 h-5 text-white" /></div>
                  </div>
                  <div className="text-center">
                    <h3 className={`text-sm font-black uppercase truncate max-w-[200px] ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{rankingStats[1].name}</h3>
                    <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">{rankingStats[1].totalHours} Horas</p>
                  </div>
                  <span className="px-4 py-1 bg-indigo-500/10 text-indigo-500 rounded-full text-[9px] font-black uppercase border border-indigo-500/20">Prata - 2º Lugar</span>
                </div>
              )}

              {/* Gold */}
              {rankingStats[0] && (
                <div onClick={() => handleStudentDetailClick(rankingStats[0].name)} className={`order-1 md:order-2 rounded-[3.5rem] p-12 border-b-[12px] shadow-2xl flex flex-col items-center gap-6 group cursor-pointer hover:scale-[1.05] transition-all relative overflow-hidden ${theme === 'dark' ? 'bg-slate-900 border-slate-800 border-b-amber-500' : 'bg-slate-900 border-slate-800 border-b-amber-500'}`}>
                  <div className="absolute inset-0 bg-gradient-to-t from-amber-500/10 to-transparent"></div>
                  <div className="relative z-10">
                    <div className="relative">
                      <div className="w-32 h-32 rounded-[2.5rem] bg-amber-400 p-1">
                        <div className="w-full h-full bg-white rounded-[2.2rem] flex items-center justify-center overflow-hidden"><User className="w-16 h-16 text-amber-200" /></div>
                      </div>
                      <div className="absolute -bottom-3 -right-3 w-14 h-14 bg-amber-500 rounded-2xl flex items-center justify-center border-4 border-slate-900 shadow-2xl"><Trophy className="w-7 h-7 text-white" /></div>
                    </div>
                  </div>
                  <div className="text-center relative z-10 space-y-2">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-500 text-white rounded-full text-[10px] font-black uppercase tracking-tighter shadow-lg"><Crown className="w-3 h-3" /> Campeão de Performance</div>
                    <h3 className="text-xl font-black uppercase text-white tracking-tighter leading-tight">{rankingStats[0].name}</h3>
                    <div className="flex justify-center gap-6 pt-4 border-t border-white/10 mt-2">
                       <div className="text-center">
                         <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest">Carga</p>
                         <p className="text-2xl font-black text-amber-400">{rankingStats[0].totalHours}h</p>
                       </div>
                       <div className="w-px h-10 bg-white/10"></div>
                       <div className="text-center">
                         <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest">Treinos</p>
                         <p className="text-2xl font-black text-amber-400">{rankingStats[0].count}</p>
                       </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Bronze */}
              {rankingStats[2] && (
                <div onClick={() => handleStudentDetailClick(rankingStats[2].name)} className={`order-3 md:order-3 rounded-[3rem] p-8 border shadow-xl flex flex-col items-center gap-4 group cursor-pointer hover:scale-[1.02] transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                  <div className="relative">
                    <div className={`w-24 h-24 rounded-3xl flex items-center justify-center border-4 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-600' : 'bg-slate-100 border-slate-200 text-slate-300'}`}><User className="w-12 h-12" /></div>
                    <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center border-4 border-white shadow-lg"><Medal className="w-5 h-5 text-white" /></div>
                  </div>
                  <div className="text-center">
                    <h3 className={`text-sm font-black uppercase truncate max-w-[200px] ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{rankingStats[2].name}</h3>
                    <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest">{rankingStats[2].totalHours} Horas</p>
                  </div>
                  <span className="px-4 py-1 bg-orange-500/10 text-orange-500 rounded-full text-[9px] font-black uppercase border border-orange-500/20">Bronze - 3º Lugar</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className={`lg:col-span-8 rounded-[3rem] border overflow-hidden shadow-2xl transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                  <div className={`px-10 py-5 border-b flex justify-between items-center text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800 text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                    <span className="flex-1">Tabela de Classificação Detalhada</span>
                    <span className="flex items-center gap-2"><ListFilter className="w-3.5 h-3.5" /> Ordenado por Horas</span>
                  </div>
                  <div className="divide-y divide-slate-800/20 max-h-[600px] overflow-y-auto custom-scrollbar">
                    {rankingStats.map((student, idx) => (
                      <div key={idx} onClick={() => handleStudentDetailClick(student.name)} className={`flex items-center gap-6 px-10 py-5 transition-all cursor-pointer group active:scale-[0.98] ${theme === 'dark' ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'}`}>
                        <div className="w-12 text-center">
                          <span className={`text-base font-black ${idx < 3 ? 'text-amber-500' : (theme === 'dark' ? 'text-slate-700' : 'text-slate-300')}`}>
                            {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={`font-black uppercase truncate leading-tight transition-colors group-hover:text-blue-500 ${theme === 'dark' ? 'text-slate-200' : 'text-slate-900'}`}>{student.name}</div>
                          <div className="text-[9px] text-slate-500 font-black uppercase mt-1 flex items-center gap-3">
                             <span className="flex items-center gap-1"><MapPinned className="w-3 h-3" /> {student.sites[0]}</span>
                             {student.role && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" /> {student.role}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-8">
                          <div className="text-right">
                             <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Treinos</p>
                             <p className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{student.count}</p>
                          </div>
                          <div className="text-right min-w-[80px]">
                             <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Performance</p>
                             <p className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{student.totalHours}h</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
              </div>

              <div className="lg:col-span-4 space-y-8">
                <div className={`rounded-[3rem] p-10 shadow-xl border space-y-8 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                  <h4 className="text-[11px] font-black uppercase flex items-center gap-3 text-slate-500 tracking-widest">
                    <TrendingUp className="w-5 h-5 text-blue-500" /> Estatísticas do Top {rankingStats.length}
                  </h4>
                  <div className="space-y-4">
                    <div className={`p-6 rounded-3xl border flex flex-col gap-1 shadow-inner transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'}`}>
                       <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Horas Acumuladas</span>
                       <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{rankingStats.reduce((a, b) => a + b.totalHours, 0)}h</span>
                    </div>
                    <div className={`p-6 rounded-3xl border flex flex-col gap-1 shadow-inner transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'}`}>
                       <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Média Performance</span>
                       <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{rankingStats.length > 0 ? Math.round(rankingStats.reduce((a, b) => a + b.totalHours, 0) / rankingStats.length) : 0}h</span>
                    </div>
                    <div className={`p-6 rounded-3xl border flex flex-col gap-1 shadow-inner transition-all ${theme === 'dark' ? 'bg-blue-900/30 border-blue-800/50' : 'bg-blue-50 border-blue-100'}`}>
                       <span className="text-[9px] text-blue-400 font-black uppercase tracking-widest">Certificações</span>
                       <span className={`text-3xl font-black ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>{rankingStats.reduce((a, b) => a + b.count, 0)}</span>
                    </div>
                  </div>
                </div>

                <div className={`rounded-[3rem] p-8 text-white shadow-2xl space-y-6 relative overflow-hidden group transition-all ${theme === 'dark' ? 'bg-slate-900 border border-slate-800' : 'bg-slate-900'}`}>
                   <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform"><Trophy className="w-24 h-24" /></div>
                   <h5 className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-500 relative z-10">Meta Operacional</h5>
                   <p className="text-sm font-medium leading-relaxed opacity-70 relative z-10">O ranking reflete o engajamento técnico direto. Alunos no Top 10 possuem prioridade em novas especializações.</p>
                   <button onClick={() => setIsGoalsModalOpen(true)} className="w-full py-4 bg-amber-500 text-slate-900 rounded-2xl text-[11px] font-black uppercase shadow-xl hover:bg-amber-400 transition-all relative z-10 active:scale-95">Ver Metas do Ciclo</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'gestao' && (
          <div className="space-y-16 animate-in duration-700">
            {isGestaoLoading ? (
              <div className={`h-[550px] flex flex-col items-center justify-center gap-10 rounded-[4rem] border-4 border-dashed shadow-2xl ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                <div className="relative">
                  <div className={`w-16 h-16 border-8 border-t-blue-500 rounded-full animate-spin ${theme === 'dark' ? 'border-slate-800' : 'border-slate-100'}`}></div>
                  <LayoutDashboard className="w-7 h-7 text-blue-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
                <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Analisando Conformidade...</span>
              </div>
            ) : (
              <>
                <div className={`rounded-[2.5rem] p-6 flex flex-wrap items-center justify-between gap-6 shadow-2xl border transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className={`flex items-center gap-4 px-6 py-3 border-r-2 mr-2 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-100'}`}>
                      <ListFilter className="w-5 h-5 text-slate-500" />
                      <span className="text-[11px] font-black uppercase text-slate-500">Status:</span>
                    </div>
                    {['valid', 'expiring', 'expired', 'na'].map(status => (
                      <button key={status} onClick={() => { toggleFilter(selectedStatuses, status, setSelectedStatuses); setSelectedCourseFilter(null); }} className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase transition-all active:scale-90 shadow-xl border-2 ${selectedStatuses.has(status) ? `${statusColor(status)} text-white border-transparent` : (theme === 'dark' ? 'bg-slate-800 text-slate-500 hover:bg-slate-700 border-slate-700' : 'bg-white text-slate-400 hover:bg-slate-50 border-slate-200')}`}>
                        {statusLabel(status)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-4">
                    {selectedCourseFilter && (
                      <button onClick={() => setSelectedCourseFilter(null)} className={`flex items-center gap-2 px-6 py-3 rounded-xl text-[10px] font-black uppercase border transition-all animate-in ${theme === 'dark' ? 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'}`}><FilterX className="w-3.5 h-3.5" /> Limpar Filtro</button>
                    )}
                    <button onClick={handleExportPDF} disabled={isExporting} className="flex items-center gap-3 px-10 py-3 bg-slate-900 text-white rounded-[1.2rem] text-[11px] font-black uppercase shadow-2xl hover:bg-black transition-all disabled:opacity-50 border border-white/10">{isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />} {isExporting ? 'Exportando...' : 'Relatório PDF'}</button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-stretch">
                   <div className={`lg:col-span-2 rounded-[4rem] p-10 border shadow-2xl flex flex-col transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`} ref={chartContainerRef}>
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-10 mb-14">
                        <div>
                          <h3 className={`text-2xl font-black uppercase tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Impacto em Operações</h3>
                          <p className="text-[11px] text-slate-500 font-black uppercase tracking-widest mt-2">Volume por Treinamento (Filtro Dinâmico)</p>
                        </div>
                        <div className={`flex p-1.5 rounded-[1.5rem] border-2 shadow-inner transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                          <button onClick={() => { setImpactCategoryTab('ESPECÍFICO'); setSelectedCourseFilter(null); }} className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${impactCategoryTab === 'ESPECÍFICO' ? (theme === 'dark' ? 'bg-slate-700 text-white shadow-xl' : 'bg-white text-slate-900 shadow-xl') : 'text-slate-500'}`}>Específicos</button>
                          <button onClick={() => { setImpactCategoryTab('SESMT'); setSelectedCourseFilter(null); }} className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${impactCategoryTab === 'SESMT' ? (theme === 'dark' ? 'bg-slate-700 text-white shadow-xl' : 'bg-white text-slate-900 shadow-xl') : 'text-slate-500'}`}>SESMT</button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pr-4" style={{ maxHeight: '600px' }}>
                        <div style={{ height: `${Math.max(550, auditImpactData.length * 50)}px` }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={auditImpactData} layout="vertical" margin={{ left: 30, right: 60, top: 20, bottom: 20 }} onClick={handleChartClick}>
                              <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke={theme === 'dark' ? '#1e293b' : '#f1f5f9'} />
                              <XAxis type="number" hide />
                              <YAxis dataKey="name" type="category" width={180} tick={(props) => {
                                const { x, y, payload } = props;
                                const isSelected = selectedCourseFilter === payload.value;
                                return (
                                  <g transform={`translate(${x},${y})`}>
                                    <text x={-10} y={0} dy={4} textAnchor="end" fill={isSelected ? "#3b82f6" : (theme === 'dark' ? "#94a3b8" : "#64748b")} style={{ fontSize: isSelected ? 10 : 9, fontWeight: isSelected ? 900 : 800, textTransform: 'uppercase', opacity: selectedCourseFilter && !isSelected ? 0.2 : 1 }}>{payload.value}</text>
                                  </g>
                                );
                              }} axisLine={false} tickLine={false} />
                              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 40px 60px -15px rgb(0 0 0 / 0.15)', padding: '15px', backgroundColor: theme === 'dark' ? '#1e293b' : '#fff' }} itemStyle={{ fontSize: 10, fontWeight: 900 }} />
                              <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 30, fontSize: 10, fontWeight: 900 }} iconType="circle" />
                              {renderBarWithHighlight('expired', '#ef4444', 'Vencido')}
                              {renderBarWithHighlight('na', '#94a3b8', 'Pendente')}
                              {renderBarWithHighlight('expiring', '#f59e0b', 'Reciclagem')}
                              {renderBarWithHighlight('valid', '#10b981', 'Realizados')}
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                   </div>

                   <div className="space-y-10">
                      <div className={`rounded-[3.5rem] p-10 text-white shadow-2xl relative overflow-hidden group border-4 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-900 border-white/10'}`}>
                        <div className="absolute top-0 right-0 p-10 opacity-5 transition-opacity"><Users className="w-32 h-32" /></div>
                        <div className="relative z-10 space-y-8">
                          <div>
                            <span className="text-[11px] font-black uppercase text-slate-500 tracking-widest">Pessoas Auditadas</span>
                            <h4 className="text-6xl font-black mt-4 leading-none tracking-tighter">{managementData.studentsThisYearCount + managementData.studentsPastYearsCount}</h4>
                          </div>
                          <div className="grid grid-cols-2 gap-8 pt-8 border-t-2 border-slate-800">
                            <div><span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Ano Atual</span><p className="text-2xl font-black text-slate-100 mt-2">{managementData.studentsThisYearCount}</p></div>
                            <div><span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Legado</span><p className="text-2xl font-black text-slate-100 mt-2">{managementData.studentsPastYearsCount}</p></div>
                          </div>
                        </div>
                      </div>

                      <div className={`rounded-[3.5rem] p-10 border shadow-2xl space-y-8 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <h4 className="text-[11px] font-black uppercase text-slate-500 flex items-center gap-3 tracking-widest"><Clock className="w-6 h-6 text-blue-500" /> Auditoria Rápida</h4>
                        <div className="space-y-6">
                          <div className={`flex justify-between items-center py-3 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-50'}`}>
                            <span className="text-[12px] font-black text-slate-500 uppercase">Snapshot</span>
                            <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{referenceDate.toLocaleDateString('pt-BR')}</span>
                          </div>
                          <div className={`flex justify-between items-center py-3 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-50'}`}>
                            <span className="text-[12px] font-black text-slate-500 uppercase tracking-widest">{selectedMonths.length > 0 ? "Realizados no Período" : "Ativos Atuais"}</span>
                            <span className="text-[12px] font-black text-emerald-600 uppercase">+{managementData.valid}</span>
                          </div>
                          <div className="flex justify-between items-center py-3">
                            <span className="text-[12px] font-black text-slate-500 uppercase tracking-widest">Gaps / Vencidos</span>
                            <span className="text-[12px] font-black text-red-600 uppercase">-{managementData.expired}</span>
                          </div>
                        </div>
                      </div>
                   </div>
                </div>

                <NominalDetailSection groupedData={managementData.groupedNominal} onAudit={(name) => setSelectedCourseAudit(name)} onStudentClick={handleStudentDetailClick} selectedCourseFilter={selectedCourseFilter} theme={theme} />
              </>
            )}
          </div>
        )}
      </main>

      {/* Modal Metas */}
      {isGoalsModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-3xl animate-in duration-300" onClick={() => setIsGoalsModalOpen(false)}>
           <div className={`w-full max-w-4xl rounded-[3rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border-4 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-white/20'}`} onClick={e => e.stopPropagation()}>
              <div className="p-8 border-b border-slate-800 flex items-center justify-between bg-slate-950 text-white">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-amber-500 rounded-2xl"><Target className="w-6 h-6 text-slate-900" /></div>
                  <div>
                    <h3 className="text-2xl font-black uppercase tracking-tighter">Metas Estratégicas {selectedYears[0] || '2025'}</h3>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Operational Excellence Program</p>
                  </div>
                </div>
                <button onClick={() => setIsGoalsModalOpen(false)} className="p-3 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-all"><X className="w-6 h-6" /></button>
              </div>
              <div className={`p-10 overflow-y-auto flex-1 space-y-12 custom-scrollbar ${theme === 'dark' ? 'bg-slate-900' : 'bg-slate-50'}`}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <div className={`p-8 rounded-[2rem] border shadow-xl space-y-4 transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                      <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center mb-2"><Rocket className="w-6 h-6 text-blue-500" /></div>
                      <h4 className={`text-sm font-black uppercase ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Engajamento</h4>
                      <p className="text-xs text-slate-500 leading-relaxed font-medium">Elevar a média de certificações por site para atingir nível diamante.</p>
                      <div className="pt-4"><div className="flex justify-between text-[10px] font-black mb-2"><span className="text-slate-500 uppercase">Status</span><span className="text-blue-500">65%</span></div><div className={`h-2 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-700' : 'bg-slate-100'}`}><div className="h-full bg-blue-500 w-[65%]" /></div></div>
                   </div>
                   <div className={`p-8 rounded-[2rem] border shadow-xl space-y-4 transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                      <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-2"><ShieldCheck className="w-6 h-6 text-emerald-500" /></div>
                      <h4 className={`text-sm font-black uppercase ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Compliance</h4>
                      <p className="text-xs text-slate-500 leading-relaxed font-medium">Manter a taxa de conformidade acima de 98% em todas as frentes.</p>
                      <div className="pt-4"><div className="flex justify-between text-[10px] font-black mb-2"><span className="text-slate-500 uppercase">Audit</span><span className="text-emerald-500">92%</span></div><div className={`h-2 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-700' : 'bg-slate-100'}`}><div className="h-full bg-emerald-500 w-[92%]" /></div></div>
                   </div>
                   <div className={`p-8 rounded-[2rem] border shadow-xl space-y-4 transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                      <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center mb-2"><Trophy className="w-6 h-6 text-amber-500" /></div>
                      <h4 className={`text-sm font-black uppercase ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Top Performance</h4>
                      <p className="text-xs text-slate-500 leading-relaxed font-medium">Certificação de multiplicador para os 10 melhores do ranking.</p>
                      <div className="pt-4"><button className="text-[9px] font-black uppercase text-amber-500 flex items-center gap-2 hover:gap-3 transition-all">Regulamento <ChevronRight className="w-3 h-3" /></button></div>
                   </div>
                </div>
              </div>
           </div>
        </div>
      )}

      {/* Modal Auditoria Curso */}
      {selectedCourseAudit && courseAuditModalData && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-3xl animate-in duration-300" onClick={() => setSelectedCourseAudit(null)}>
          <div className={`w-full max-w-4xl rounded-[3rem] shadow-2xl flex flex-col max-h-[80vh] overflow-hidden border-4 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-white/20'}`} onClick={e => e.stopPropagation()}>
            <div className={`p-8 border-b flex items-center justify-between transition-all ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
              <div>
                <h3 className={`text-2xl font-black uppercase tracking-tighter leading-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedCourseAudit}</h3>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">Mapeamento Nominal de Conformidade</p>
              </div>
              <button onClick={() => setSelectedCourseAudit(null)} className={`p-3 rounded-xl shadow-md transition-all active:scale-90 border ${theme === 'dark' ? 'bg-slate-700 border-slate-600 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-400 hover:text-slate-900'}`}><X className="w-6 h-6" /></button>
            </div>
            <div className={`p-8 overflow-y-auto flex-1 custom-scrollbar ${theme === 'dark' ? 'bg-slate-900' : 'bg-white'}`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {(Object.entries(courseAuditModalData) as [string, string[]][]).map(([status, students]) => (
                  <div key={status} className="space-y-4">
                    <div className={`flex items-center gap-3 pb-3 border-b-2 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-50'}`}>
                      <div className={`w-2.5 h-2.5 rounded-full shadow-lg ${statusColor(status)}`}></div>
                      <span className={`text-[11px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-slate-300' : 'text-slate-900'}`}>{statusLabel(status)} ({students.length})</span>
                    </div>
                    <div className="space-y-2">
                      {students.map((name, i) => (
                        <div key={i} onClick={() => handleStudentDetailClick(name)} className={`p-3 border-2 rounded-xl text-[11px] font-black uppercase truncate cursor-pointer transition-all active:scale-95 group ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-white' : 'bg-slate-50 border-slate-100 text-slate-700 hover:bg-white hover:shadow-lg'}`}>
                          <span className="text-slate-500 mr-2 text-[9px]">{i + 1 < 10 ? `0${i+1}` : i+1}</span> {name}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Aluno */}
      {selectedStudent && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-2xl animate-in duration-300" onClick={() => setSelectedStudent(null)}>
          <div className={`w-full max-w-lg rounded-[2.5rem] shadow-2xl flex flex-col max-h-[80vh] overflow-hidden border-4 transition-all ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-white/20'}`} onClick={e => e.stopPropagation()}>
            <div className={`p-6 border-b-2 flex items-center justify-between transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-50/50 border-slate-100'}`}>
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl border-2 ${theme === 'dark' ? 'bg-slate-950 border-slate-800 text-blue-500' : 'bg-slate-900 border-slate-800 text-white'}`}><User className="w-7 h-7" /></div>
                <div>
                  <h3 className={`text-xl font-black uppercase tracking-tighter leading-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedStudent.name}</h3>
                  <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mt-1 flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>{selectedStudent.sites.join(' / ')}</p>
                </div>
              </div>
              <button onClick={() => setSelectedStudent(null)} className={`p-2.5 rounded-xl shadow-md active:scale-90 transition-all border ${theme === 'dark' ? 'bg-slate-700 border-slate-600 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-400 hover:text-slate-900'}`} aria-label="Fechar"><X className="w-5 h-5" /></button>
            </div>
            <div className={`p-6 space-y-8 overflow-y-auto custom-scrollbar ${theme === 'dark' ? 'bg-slate-900' : 'bg-white'}`}>
              <div className="grid grid-cols-3 gap-4">
                <div className={`p-4 rounded-2xl text-center border shadow-inner transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'}`}>
                  <span className="text-[9px] text-slate-500 font-black uppercase block mb-1 tracking-widest">Performance</span>
                  <div className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedStudent.totalHours}h</div>
                </div>
                <div className={`p-4 rounded-2xl text-center border shadow-inner transition-all ${theme === 'dark' ? 'bg-emerald-900/30 border-emerald-800/50' : 'bg-emerald-50 border-emerald-100'}`}>
                  <span className="text-[9px] text-emerald-500 font-black uppercase block mb-1 tracking-widest">Certificados</span>
                  <div className={`text-2xl font-black ${theme === 'dark' ? 'text-emerald-400' : 'text-emerald-700'}`}>{selectedStudent.courses.filter(c => c.status === 'valid' || c.status === 'expiring').length}</div>
                </div>
                <div className={`p-4 rounded-2xl text-center border shadow-inner transition-all ${theme === 'dark' ? 'bg-red-900/30 border-red-800/50' : 'bg-red-50 border-red-100'}`}>
                  <span className="text-[9px] text-red-500 font-black uppercase block mb-1 tracking-widest">Gaps</span>
                  <div className={`text-2xl font-black ${theme === 'dark' ? 'text-red-400' : 'text-red-700'}`}>{selectedStudent.courses.filter(c => c.status === 'expired' || c.status === 'na').length}</div>
                </div>
              </div>
              <div className="space-y-4">
                <h5 className="text-[11px] font-black text-slate-500 uppercase tracking-widest px-1">Histórico de Formação</h5>
                <div className="space-y-3">
                  {selectedStudent.courses.map((course, idx) => (
                    <div key={idx} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${theme === 'dark' ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-100 hover:bg-white hover:shadow-lg'}`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-3 h-3 rounded-full shadow-md ${statusColor(course.status)}`}></div>
                        <span className={`text-[12px] font-black uppercase tracking-tight ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>{course.name}</span>
                      </div>
                      <span className="text-[10px] font-black text-slate-500 uppercase">{course.hours}h</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className={`py-16 px-12 text-center border-t transition-all ${theme === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="max-w-4xl mx-auto space-y-4">
          <Logo className="h-6 mx-auto grayscale opacity-40" />
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.5em]">OMG Analytics Intelligence &copy; {new Date().getFullYear()}</p>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; } 
        .custom-scrollbar::-webkit-scrollbar-track { background: ${theme === 'dark' ? '#0f172a' : '#f1f5f9'}; border-radius: 10px; } 
        .custom-scrollbar::-webkit-scrollbar-thumb { background: ${theme === 'dark' ? '#334155' : '#cbd5e1'}; border-radius: 10px; border: 2px solid ${theme === 'dark' ? '#0f172a' : '#f1f5f9'}; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: ${theme === 'dark' ? '#475569' : '#94a3b8'}; }
      `}</style>
    </div>
  );
};

export default App;
