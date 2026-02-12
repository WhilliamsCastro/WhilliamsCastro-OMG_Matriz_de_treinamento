
export interface TrainingRecord {
  studentName: string;
  courseName: string;
  date: string; // Data de conclusão/fim
  site: string;
  cpf?: string;
  role?: string; // Função
  startDate?: string;
}

export interface CourseDetail {
  name: string;
  hours: number;
  date: string;
  validity: string;
  expiryDate: Date | null;
  status: 'valid' | 'expiring' | 'expired' | 'na';
}

export interface TrainingStats {
  name: string;
  count: number;
  totalHours: number;
  courses: CourseDetail[];
  sites: string[];
  cpf?: string;
  role?: string;
}

export interface CourseStats {
  course: string;
  count: number;
}

export type AppTab = 'ranking' | 'gestao' | 'extrato';

export type DetailViewType = 'valid' | 'expiring' | 'expired' | 'na' | 'none';

// Tipos para o Extrato de Despesas
export interface ExpenseCondition {
  id: string;
  label: string;
  value: number;
  category: 'refeicao' | 'diaria' | 'deslocamento' | 'extra';
}

export interface DailyExpense {
  date: string;
  dayOfWeek: string;
  selectedConditionIds: string[];
}

// Registro de Despesa Histórica (Alinhado com a imagem do Excel)
export interface ExpenseRecord {
  id: string;
  instructor: string;
  date: string;
  condition: string;
  category: string;
  value: number;
  local: string;
  state: string;
}
