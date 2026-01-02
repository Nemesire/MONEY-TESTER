import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import { Modal, Button, Card, ProgressBar, Input } from './common/UIComponents.tsx';
import { IconLayout, NAV_ITEMS, IconSparkles, IconPiggyBank, IconTrophy, ACHIEVEMENT_DEFINITIONS, IconArrowUp, IconArrowDown, IconPlus, IconTrash, IconX, IconAcademicCap } from '../constants.tsx';
import { Alert, WidgetType, Transaction, TransactionType } from '../types.ts';
import { getAIFinancialSummary } from '../services/geminiService.ts';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area, ReferenceLine } from 'recharts';


// --- WIDGET DEFINITIONS ---

const ComprehensiveFinancialSummaryWidget: React.FC = () => {
    const { getExpandedTransactionsForYear } = useApp();
    
    const getInitialDates = () => {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - 30);
        return {
            start: startDate.toISOString().split('T')[0],
            end: endDate.toISOString().split('T')[0],
        };
    };

    const [dateRange, setDateRange] = useState(getInitialDates());

    const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setDateRange(prev => ({ ...prev, [name]: value }));
    };

    const summaryData = useMemo(() => {
        const now = new Date();
        const currentUTCYear = now.getUTCFullYear();
        const lastYear = currentUTCYear - 1;

        const allTransactions = [
            ...getExpandedTransactionsForYear(currentUTCYear),
            ...getExpandedTransactionsForYear(lastYear)
        ];

        const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const data: any[] = [];
        const currentUTCMonth = now.getUTCMonth();

        // Last 5 months for bar/line charts
        for (let i = 4; i >= 0; i--) {
            const targetMonth = currentUTCMonth - i;
            const date = new Date(Date.UTC(currentUTCYear, targetMonth, 1));
            const year = date.getUTCFullYear();
            const month = date.getUTCMonth();

            const monthlyTransactions = allTransactions.filter(t => {
                if (t.isExcluded) return false;
                const tDate = new Date(t.date + 'T00:00:00Z');
                return tDate.getUTCFullYear() === year && tDate.getUTCMonth() === month;
            });

            const income = monthlyTransactions.filter(t => t.type === TransactionType.INCOME).reduce((sum, t) => sum + t.amount, 0);
            const expenses = monthlyTransactions.filter(t => t.type === TransactionType.EXPENSE).reduce((sum, t) => sum + t.amount, 0);

            data.push({
                name: monthNames[month],
                Ingresos: income,
                Gastos: expenses,
                Ahorro: income - expenses,
            });
        }

        let accumulatedSavings = 0;
        const lineChartData = data.map(monthData => {
            accumulatedSavings += monthData.Ahorro;
            return { ...monthData, "Ahorro acumulado": accumulatedSavings };
        });

        // Expense distribution for selected date range
        const startDate = new Date(dateRange.start + 'T00:00:00Z');
        const endDate = new Date(dateRange.end + 'T23:59:59Z');

        const expenseDistribution = allTransactions
            .filter(t => {
                if (t.isExcluded || t.type !== TransactionType.EXPENSE) return false;
                const tDate = new Date(t.date + 'T00:00:00Z');
                return tDate >= startDate && tDate <= endDate;
            })
            .reduce((acc, t) => {
                const category = t.category || 'Sin categoría';
                acc[category] = (acc[category] || 0) + t.amount;
                return acc;
            }, {} as Record<string, number>);

        const pieChartData = Object.entries(expenseDistribution).map(([name, value]) => ({
            name,
            value,
        }));

        return { barChartData: data, lineChartData, pieChartData };
    }, [getExpandedTransactionsForYear, dateRange]);

    const PIE_COLORS = ['#F59E0B', '#3B82F6', '#22C55E', '#f87171', '#9CA3AF'];

    const RADIAN = Math.PI / 180;
    const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, index }: any) => {
        const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
        const x = cx + radius * Math.cos(-midAngle * RADIAN);
        const y = cy + radius * Math.sin(-midAngle * RADIAN);

        if (percent * 100 < 5) return null;

        return (
            <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" className="font-bold text-sm">
                {`${(percent * 100).toFixed(0)}%`}
            </text>
        );
    };

    return (
        <Card>
            <div className="mb-8">
                <h3 className="text-xl font-bold text-center mb-2 text-slate-200">Distribución de gastos</h3>
                <div className="flex flex-wrap justify-center items-center mb-4 gap-4 text-sm">
                    <label htmlFor="summaryStartDate" className="text-slate-400">Desde:</label>
                    <input type="date" id="summaryStartDate" name="start" value={dateRange.start} onChange={handleDateChange} className="bg-slate-700 border border-slate-600 rounded-md p-1 text-slate-100 text-xs focus:ring-primary focus:border-primary" />
                    <label htmlFor="summaryEndDate" className="text-slate-400">Hasta:</label>
                    <input type="date" id="summaryEndDate" name="end" value={dateRange.end} onChange={handleDateChange} className="bg-slate-700 border border-slate-600 rounded-md p-1 text-slate-100 text-xs focus:ring-primary focus:border-primary" />
                </div>
                 {summaryData.pieChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie
                                data={summaryData.pieChartData}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={renderCustomizedLabel}
                                outerRadius={120}
                                fill="#8884d8"
                                dataKey="value"
                            >
                                {summaryData.pieChartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`} contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155' }} labelStyle={{ color: '#F1F5F9' }}/>
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                 ) : (
                    <div className="text-center py-10 text-slate-500">No hay datos de gastos para mostrar en el periodo seleccionado.</div>
                 )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <h3 className="text-xl font-bold text-center mb-4 text-slate-200">Ingresos vs Gastos</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={summaryData.barChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                            <XAxis dataKey="name" stroke="#94A3B8" />
                            <YAxis stroke="#94A3B8" tickFormatter={(value) => `€${value/1000}k`}/>
                            <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`} contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155' }} labelStyle={{ color: '#F1F5F9' }}/>
                            <Legend />
                            <Bar dataKey="Ingresos" fill="#4ade80" />
                            <Bar dataKey="Gastos" fill="#f87171" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                 <div>
                    <h3 className="text-xl font-bold text-center mb-4 text-slate-200">Ahorro Acumulado</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={summaryData.lineChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                            <XAxis dataKey="name" stroke="#94A3B8"/>
                            <YAxis stroke="#94A3B8" tickFormatter={(value) => `€${value/1000}k`}/>
                            <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`} contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155' }} labelStyle={{ color: '#F1F5F9' }}/>
                            <Legend />
                            <Line type="monotone" dataKey="Ahorro acumulado" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }}/>
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </Card>
    );
};

const CurrentMonthTrendsWidget: React.FC = () => {
    const { getExpandedTransactionsForYear } = useApp();

    const getInitialDates = () => {
        const today = new Date();
        const year = today.getUTCFullYear();
        const month = today.getUTCMonth();

        const defaultEndDate = new Date(Date.UTC(year, month, 25));
        const defaultStartDate = new Date(Date.UTC(year, month - 1, 26));
        
        return {
            start: defaultStartDate.toISOString().split('T')[0],
            end: defaultEndDate.toISOString().split('T')[0],
        };
    };

    const [dateRange, setDateRange] = useState(getInitialDates());

    const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setDateRange(prev => ({ ...prev, [name]: value }));
    };

    const trendsData = useMemo(() => {
        if (!dateRange.start || !dateRange.end) return [];

        const startDateStr = dateRange.start;
        const endDateStr = dateRange.end;
        const startDate = new Date(startDateStr);
        const endDate = new Date(endDateStr);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate > endDate) return [];

        const startYear = startDate.getFullYear();
        const endYear = endDate.getFullYear();
        let allExpandedTransactions: Transaction[] = [];
        
        for (let y = startYear; y <= endYear; y++) {
            allExpandedTransactions.push(...getExpandedTransactionsForYear(y));
        }

        const dailyNet: Record<string, number> = {};
        allExpandedTransactions.forEach(t => {
            if (t.isExcluded) return;
            if (t.date >= startDateStr && t.date <= endDateStr) {
                if (!dailyNet[t.date]) dailyNet[t.date] = 0;
                if (t.type === TransactionType.INCOME) {
                    dailyNet[t.date] += t.amount;
                } else if (t.type === TransactionType.EXPENSE) {
                    dailyNet[t.date] -= t.amount;
                }
            }
        });

        const data = [];
        const currentDate = new Date(startDate);
        const finalDate = new Date(endDate);
        let runningBalance = 0; 
        
        while (currentDate <= finalDate) {
            const dateStr = currentDate.toISOString().split('T')[0];
            const netChange = dailyNet[dateStr] || 0;
            
            runningBalance += netChange;

            data.push({
                date: dateStr,
                day: `${currentDate.getDate()}/${currentDate.getMonth() + 1}`,
                balance: runningBalance,
                dailyChange: netChange
            });

            currentDate.setDate(currentDate.getDate() + 1);
        }

        return data;
    }, [dateRange, getExpandedTransactionsForYear]);

    const formatYAxis = (value: number) => {
        if (Math.abs(value) >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
        if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}k`;
        return String(Math.round(value));
    };

    const gradientOffset = () => {
        if (trendsData.length === 0) return 0;
        
        const dataMax = Math.max(...trendsData.map((i) => i.balance));
        const dataMin = Math.min(...trendsData.map((i) => i.balance));
      
        if (dataMax <= 0) return 0;
        if (dataMin >= 0) return 1;
      
        return dataMax / (dataMax - dataMin);
    };
      
    const off = gradientOffset();

    return (
        <Card className="overflow-hidden">
            <div className="flex flex-wrap justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <span className="bg-primary/20 p-2 rounded-lg text-primary"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg></span>
                    Evolución del Saldo (Periodo)
                </h3>
                <div className="flex items-center gap-2 text-sm flex-wrap bg-slate-800 p-1.5 rounded-lg border border-slate-700">
                    <input 
                        type="date" 
                        name="start" 
                        value={dateRange.start} 
                        onChange={handleDateChange} 
                        className="bg-transparent border-none text-slate-300 text-xs focus:ring-0 cursor-pointer" 
                    />
                    <span className="text-slate-500">-</span>
                    <input 
                        type="date" 
                        name="end" 
                        value={dateRange.end} 
                        onChange={handleDateChange} 
                        className="bg-transparent border-none text-slate-300 text-xs focus:ring-0 cursor-pointer" 
                    />
                </div>
            </div>
            
            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendsData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                            <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
                                <stop offset={off} stopColor="#4ade80" stopOpacity={0.2}/>
                                <stop offset={off} stopColor="#d946ef" stopOpacity={0.2}/>
                            </linearGradient>
                            <linearGradient id="splitStroke" x1="0" y1="0" x2="0" y2="1">
                                <stop offset={off} stopColor="#4ade80" stopOpacity={1}/>
                                <stop offset={off} stopColor="#d946ef" stopOpacity={1}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                        <XAxis 
                            dataKey="day" 
                            stroke="#64748B" 
                            fontSize={11} 
                            tickLine={false}
                            axisLine={false}
                            minTickGap={30}
                        />
                        <YAxis 
                            stroke="#64748B" 
                            fontSize={11} 
                            tickFormatter={formatYAxis} 
                            tickLine={false}
                            axisLine={false}
                            width={45}
                            domain={['auto', 'auto']}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                            labelStyle={{ color: '#94A3B8', marginBottom: '4px' }}
                            formatter={(value: number, name: string) => {
                                if (name === 'balance') return [`€${value.toFixed(2)}`, "Acumulado (Periodo)"];
                                return [`€${value.toFixed(2)}`, name];
                            }}
                        />
                        <ReferenceLine y={0} stroke="#64748B" strokeDasharray="3 3" />
                        <Area 
                            type="monotone" 
                            dataKey="balance" 
                            stroke="url(#splitStroke)" 
                            strokeWidth={3} 
                            fill="url(#splitColor)" 
                            animationDuration={1500}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
};


const AIFinancialSummaryWidget: React.FC = () => {
    const { transactions } = useApp();
    const [summary, setSummary] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleGenerateSummary = async () => {
        setIsLoading(true);
        const result = await getAIFinancialSummary(transactions);
        setSummary(result);
        setIsLoading(false);
    };

    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                <IconSparkles className="w-6 h-6 text-primary" />
                Resumen IA del Último Mes
            </h3>
            {summary ? (
                <div className="prose prose-sm prose-invert text-slate-300">{summary}</div>
            ) : (
                <p className="text-slate-400 text-sm">Obtén un resumen rápido de tus ingresos y gastos de los últimos 30 días.</p>
            )}
            <div className="mt-4 text-right">
                <Button variant="ghost" onClick={handleGenerateSummary} disabled={isLoading}>
                    {isLoading ? 'Analizando...' : 'Actualizar Resumen'}
                </Button>
            </div>
        </Card>
    );
};

const AlertsWidget: React.FC = () => {
    const { alerts } = useApp();
    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-4">Alertas Próximas</h3>
            {alerts.length > 0 ? (
                <ul className="space-y-3">
                    {alerts.slice(0, 3).map(alert => (
                        <li key={alert.id} className="p-2 bg-slate-700/50 rounded-md">
                            <p className="font-semibold text-amber-400 text-sm">{alert.title}</p>
                            <p className="text-xs text-slate-400">Vence: {new Date(alert.date).toLocaleDateString()}</p>
                        </li>
                    ))}
                    {alerts.length > 3 && (
                        <NavLink to="/alerts" className="text-sm text-primary hover:underline block text-center mt-3">
                            Ver todas ({alerts.length})
                        </NavLink>
                    )}
                </ul>
            ) : (
                <p className="text-slate-500 text-sm text-center py-4">No tienes alertas pendientes.</p>
            )}
        </Card>
    );
}

const AnnualPaymentsWidget: React.FC = () => {
    const { receipts, insurancePolicies } = useApp();

    const upcomingPayments = useMemo(() => {
        const today = new Date();
        const nextYear = new Date();
        nextYear.setFullYear(today.getFullYear() + 1);

        const annualReceipts = receipts
            .filter(r => r.frequency === 'annually' && new Date(r.date) >= today && new Date(r.date) <= nextYear)
            .map(r => ({ id: r.id, name: r.title, date: r.date, amount: r.amount, type: 'Recibo' }));

        const annualPolicies = insurancePolicies
            .filter(p => p.paymentFrequency === 'annually' && new Date(p.renewalDate) >= today && new Date(p.renewalDate) <= nextYear)
            .map(p => ({ id: p.id, name: p.name, date: p.renewalDate, amount: p.premium, type: 'Seguro' }));

        return [...annualReceipts, ...annualPolicies].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [receipts, insurancePolicies]);

    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-4">Próximos Pagos Anuales</h3>
            {upcomingPayments.length > 0 ? (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                             <tr className="border-b border-slate-700">
                                <th className="p-2">Concepto</th>
                                <th className="p-2 text-right">Importe</th>
                                <th className="p-2 text-right">Fecha</th>
                            </tr>
                        </thead>
                        <tbody>
                            {upcomingPayments.slice(0, 5).map(p => (
                                <tr key={`${p.type}-${p.id}`} className="border-b border-slate-800">
                                    <td className="p-2 font-semibold">{p.name} <span className="text-xs text-slate-400">({p.type})</span></td>
                                    <td className="p-2 text-right font-mono text-danger">-€{p.amount.toFixed(2)}</td>
                                    <td className="p-2 text-right text-slate-400">{new Date(p.date).toLocaleDateString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-slate-500 text-sm text-center py-4">No hay pagos anuales programados para los próximos 12 meses.</p>
            )}
        </Card>
    );
};

const MonthlySummaryWidget: React.FC = () => {
    const { getExpandedTransactionsForYear } = useApp();

    const summary = useMemo(() => {
        const now = new Date();
        const currentYear = now.getUTCFullYear();
        const currentMonth = now.getUTCMonth();

        const allCurrentYearTransactions = getExpandedTransactionsForYear(currentYear);

        const currentMonthTransactions = allCurrentYearTransactions.filter(t => {
            if(t.isExcluded) return false;
            const tDate = new Date(t.date + 'T00:00:00Z');
            return tDate.getUTCFullYear() === currentYear && tDate.getUTCMonth() === currentMonth;
        });

        let income = 0;
        let expense = 0;

        currentMonthTransactions.forEach(t => {
            if (t.type === TransactionType.INCOME) income += t.amount;
            if (t.type === TransactionType.EXPENSE || t.type === TransactionType.SAVING) expense += t.amount;
        });
        
        return { income, expense, balance: income - expense };
    }, [getExpandedTransactionsForYear]);
    
     return (
        <Card>
            <div className="grid grid-cols-1 sm:grid-cols-3 sm:divide-x sm:divide-slate-700 text-center">
                <div className="p-4">
                    <h4 className="font-semibold text-slate-400">Ingresos (Mes Actual)</h4>
                    <p className="text-3xl font-bold text-secondary mt-2">€{summary.income.toFixed(2)}</p>
                </div>
                <div className="p-4">
                     <h4 className="font-semibold text-slate-400">Gastos y Ahorros (Mes Actual)</h4>
                    <p className="text-3xl font-bold text-danger mt-2">€{summary.expense.toFixed(2)}</p>
                </div>
                <div className="p-4">
                    <h4 className="font-semibold text-slate-400">Balance (Mes Actual)</h4>
                    <p className={`text-3xl font-bold mt-2 ${summary.balance >= 0 ? 'text-white' : 'text-danger'}`}>
                        €{summary.balance.toFixed(2)}
                    </p>
                </div>
            </div>
        </Card>
    );
};

const GoalsWidget: React.FC = () => {
    const { goals } = useApp();
    const sortedGoals = useMemo(() => {
        return [...goals].sort((a, b) => {
            const progressA = a.targetAmount > 0 ? (a.currentAmount / a.targetAmount) : 0;
            const progressB = b.targetAmount > 0 ? (b.currentAmount / b.targetAmount) : 0;
            return progressB - progressA; // Sort by progress descending
        });
    }, [goals]);

    return (
        <Card className="overflow-hidden">
            <h3 className="text-lg font-bold text-white mb-4">Metas Financieras</h3>
            {sortedGoals.length > 0 ? (
                <ul className="space-y-4">
                    {sortedGoals.slice(0, 3).map(goal => {
                        const rawProgress = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                        const visualProgress = Math.min(rawProgress, 100);
                        
                        return (
                            <li key={goal.id} className="w-full">
                                <div className="flex justify-between items-center mb-1">
                                    <p className="font-semibold text-white truncate flex-1 mr-2 min-w-0" title={goal.name}>{goal.name}</p>
                                    <p className="text-sm text-slate-400 font-mono whitespace-nowrap">{rawProgress.toFixed(0)}%</p>
                                </div>
                                <ProgressBar value={visualProgress} colorClass="bg-secondary" />
                                <p className="text-xs text-slate-500 text-right mt-1 truncate">
                                    €{goal.currentAmount.toFixed(2)} / €{goal.targetAmount.toFixed(2)}
                                </p>
                            </li>
                        );
                    })}
                    {sortedGoals.length > 3 && (
                        <NavLink to="/goals" className="text-sm text-primary hover:underline block text-center mt-4">
                            Ver todas las metas ({sortedGoals.length})
                        </NavLink>
                    )}
                </ul>
            ) : (
                <p className="text-slate-500 text-sm text-center py-4">No tienes metas definidas.</p>
            )}
        </Card>
    );
};

const SavingsSummaryWidget: React.FC = () => {
    const { transactions } = useApp();

    const savingsData = useMemo(() => {
        const savingsTransactions = transactions
            .filter(t => t.type === TransactionType.SAVING || t.category === 'Retiro de Ahorros')
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
        let balance = 0;
        savingsTransactions.forEach(t => {
            if (t.type === TransactionType.SAVING) {
                balance += t.amount;
            } else { // Retiro de Ahorros
                balance -= t.amount;
            }
        });

        return {
            balance,
            history: savingsTransactions.slice(0, 3),
        };
    }, [transactions]);

    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <IconPiggyBank className="w-6 h-6 text-info" />
                Resumen de Ahorro
            </h3>
            {savingsData.history.length > 0 ? (
                <div>
                    <p className="text-sm text-slate-400">Balance Total</p>
                    <p className="text-3xl font-bold text-info mb-4">€{savingsData.balance.toFixed(2)}</p>
                    <h4 className="text-sm font-semibold text-slate-300 mb-2">Últimos Movimientos:</h4>
                    <ul className="space-y-2">
                        {savingsData.history.map(t => (
                             <li key={t.id} className="flex justify-between text-sm">
                                <span className="truncate pr-2">{t.description}</span>
                                <span className={`font-mono font-semibold ${t.type === TransactionType.SAVING ? 'text-info' : 'text-danger'}`}>
                                    {t.type === TransactionType.SAVING ? '+' : '-'}€{t.amount.toFixed(2)}
                                </span>
                            </li>
                        ))}
                    </ul>
                     <NavLink to="/goals?view=savings" className="text-sm text-primary hover:underline block text-center mt-4">
                        Gestionar Ahorros
                    </NavLink>
                </div>
            ) : (
                <div className="text-center py-4">
                    <p className="text-slate-500 text-sm">No has iniciado tus ahorros.</p>
                     <NavLink to="/goals?view=savings" className="text-sm text-primary hover:underline block mt-2">
                        ¡Empieza a ahorrar ahora!
                    </NavLink>
                </div>
            )}
        </Card>
    );
};

const AchievementsWidget: React.FC = () => {
    const { achievements } = useApp();
    const unlockedCount = achievements.length;
    const totalCount = ACHIEVEMENT_DEFINITIONS.length;
    const progress = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;

    const lastUnlocked = useMemo(() => {
        if (achievements.length === 0) return null;
        const sorted = [...achievements].sort((a, b) => new Date(b.unlockedDate).getTime() - new Date(a.unlockedDate).getTime());
        const last = sorted[0];
        return ACHIEVEMENT_DEFINITIONS.find(def => def.id === last.id);
    }, [achievements]);

    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-4">Logros</h3>
            {achievements.length > 0 ? (
                <div className="text-center">
                    <IconTrophy className="w-12 h-12 mx-auto text-primary" />
                    <p className="mt-2 font-bold text-xl">{unlockedCount} / {totalCount}</p>
                    <p className="text-sm text-slate-400">Logros desbloqueados</p>
                    <div className="mt-3">
                        <ProgressBar value={progress} colorClass="bg-primary" />
                    </div>
                    {lastUnlocked && (
                        <div className="mt-3 text-xs text-left text-slate-400 bg-slate-700/50 p-2 rounded-md">
                            <p className="font-semibold text-slate-300">Último logro:</p>
                            <p className="flex items-center gap-2 mt-1">
                                <span className="text-lg">{lastUnlocked.icon}</span>
                                <span>{lastUnlocked.name}</span>
                            </p>
                        </div>
                    )}
                    <NavLink to="/achievements" className="text-sm text-primary hover:underline block text-center mt-3">
                        Ver todos
                    </NavLink>
                </div>
            ) : (
                <div className="text-center py-4">
                    <IconTrophy className="w-12 h-12 mx-auto text-slate-500" />
                    <p className="text-slate-500 text-sm mt-2">Aún no has desbloqueado logros.</p>
                     <NavLink to="/achievements" className="text-sm text-primary hover:underline block text-center mt-3">
                        Ver todos
                    </NavLink>
                </div>
            )}
        </Card>
    );
};


const ExpenseDistributionWidget: React.FC = () => {
    const { getExpandedTransactionsForYear, budgets, expenseCategories } = useApp();

    const distributionData = useMemo(() => {
        const now = new Date();
        const currentYear = now.getUTCFullYear();
        const currentUTCMonth = now.getUTCMonth();

        const allCurrentYearTransactions = getExpandedTransactionsForYear(currentYear);

        const currentMonthExpenses = allCurrentYearTransactions.filter(t => {
            if (t.isExcluded || t.type !== TransactionType.EXPENSE) return false;
            const tDate = new Date(t.date + 'T00:00:00Z');
            return tDate.getUTCFullYear() === currentYear && tDate.getUTCMonth() === currentUTCMonth;
        });

        const totalMonthlyExpenses = currentMonthExpenses.reduce((sum, t) => sum + t.amount, 0);
        const totalMonthlyBudget = budgets
            .filter(b => b.type === 'spending-limit')
            .reduce((sum, b) => sum + b.targetAmount, 0);

        const expensesByCategory = currentMonthExpenses.reduce((acc, t) => {
            const category = t.category || 'Otros';
            acc[category] = (acc[category] || 0) + t.amount;
            return acc;
        }, {} as Record<string, number>);

        const categoryIconMap = new Map(expenseCategories.map(c => [c.name, c.icon]));

        const topCategories = Object.entries(expensesByCategory)
            .map(([name, value]) => ({
                name,
                value,
                icon: categoryIconMap.get(name) || '🛒',
            }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 8);

        return {
            totalMonthlyExpenses,
            totalMonthlyBudget,
            topCategories
        };
    }, [getExpandedTransactionsForYear, budgets, expenseCategories]);

    const categoryColors = [
        'bg-blue-500/20 text-blue-300 border-blue-400',
        'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400',
        'bg-pink-500/20 text-pink-300 border-pink-400',
        'bg-yellow-500/20 text-yellow-300 border-yellow-400',
        'bg-teal-500/20 text-teal-300 border-teal-400',
        'bg-red-500/20 text-red-300 border-red-400',
        'bg-purple-500/20 text-purple-300 border-purple-400',
        'bg-green-500/20 text-green-300 border-green-400',
    ];

    const leftCategories = distributionData.topCategories.slice(0, 4);
    const rightCategories = distributionData.topCategories.slice(4, 8);
    
    return (
        <Card>
            <h3 className="text-lg font-bold text-white mb-4 text-center">Distribución de Gastos (Mes)</h3>
            <div className="flex flex-wrap justify-around items-center gap-4">
                {/* Left Categories */}
                <div className="space-y-4">
                    {leftCategories.map((cat, index) => (
                        <div key={cat.name} className="flex flex-col items-center text-center w-28">
                            <p className="text-sm font-semibold truncate w-full">{cat.name}</p>
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl my-1 border-2 ${categoryColors[index]}`}>
                                {cat.icon}
                            </div>
                            <p className="text-lg font-bold">€{cat.value.toFixed(2)}</p>
                        </div>
                    ))}
                </div>

                {/* Center Circle */}
                <div className="flex-shrink-0 w-48 h-48 rounded-full border-8 border-slate-700 flex flex-col items-center justify-center p-4 my-4">
                    <p className="text-slate-400 text-lg font-semibold">Gastos</p>
                    <p className="text-2xl font-bold text-danger my-1">€{distributionData.totalMonthlyExpenses.toFixed(2)}</p>
                    <p className="text-sm text-info">de €{distributionData.totalMonthlyBudget.toFixed(2)}</p>
                </div>

                {/* Right Categories */}
                <div className="space-y-4">
                     {rightCategories.map((cat, index) => (
                        <div key={cat.name} className="flex flex-col items-center text-center w-28">
                            <p className="text-sm font-semibold truncate w-full">{cat.name}</p>
                             <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl my-1 border-2 ${categoryColors[index + 4]}`}>
                                {cat.icon}
                            </div>
                            <p className="text-lg font-bold">€{cat.value.toFixed(2)}</p>
                        </div>
                    ))}
                </div>
            </div>
        </Card>
    );
};

const FIRETrackerWidget: React.FC = () => {
    const navigate = useNavigate();
    const { financialSimulations, updateFinancialSimulation } = useApp();
    const [selectedSimId, setSelectedSimId] = useState<string>('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [contributionAmount, setContributionAmount] = useState('');

    useEffect(() => {
        if (financialSimulations.length > 0 && !selectedSimId) {
            setSelectedSimId(financialSimulations[0].id);
        }
    }, [financialSimulations, selectedSimId]);

    const activeSimulation = useMemo(() => 
        financialSimulations.find(s => s.id === selectedSimId), 
    [financialSimulations, selectedSimId]);

    const fireData = useMemo(() => {
        if (!activeSimulation) return { current: 0, target: 0, progress: 0 };

        const current = activeSimulation.currentAmount;
        
        // Calculate Target based on 4% rule
        const monthlyLifestyleCost = activeSimulation.monthlyIncome * 0.80; // Needs + Wants
        const annualLifestyleCost = monthlyLifestyleCost * 12;
        const futureAnnualCost = annualLifestyleCost * Math.pow(1 + (activeSimulation.inflationRate / 100), activeSimulation.projectionYears);
        const target = futureAnnualCost * 25; // 4% rule

        const progress = target > 0 ? (current / target) * 100 : 0;

        return { current, target, progress };
    }, [activeSimulation]);

    const handleAddContribution = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeSimulation) return;
        const amount = parseFloat(contributionAmount);
        if (isNaN(amount) || amount <= 0) return;

        updateFinancialSimulation({
            ...activeSimulation,
            currentAmount: activeSimulation.currentAmount + amount
        });
        setContributionAmount('');
        setIsAddModalOpen(false);
    };

    if (financialSimulations.length === 0) {
        return (
            <Card className="flex flex-col items-center justify-center py-8">
                <IconAcademicCap className="w-12 h-12 text-slate-500 mb-2"/>
                <p className="text-slate-400 text-center mb-4">No hay simulaciones de FIRE creadas.</p>
                <Button onClick={() => navigate('/financial-freedom')}>Crear Simulación</Button>
            </Card>
        );
    }

    return (
        <Card>
            <div className="flex justify-between items-start mb-1">
                <h3 
                    className="text-lg font-bold text-white flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => navigate('/financial-freedom')}
                    title="Ir a Libertad Financiera"
                >
                    <IconAcademicCap className="w-6 h-6 text-primary" />
                    Objetivo FIRE (4%)
                </h3>
                <select 
                    value={selectedSimId} 
                    onChange={(e) => setSelectedSimId(e.target.value)}
                    className="bg-slate-700 border-none text-sm rounded-md p-1 focus:ring-0 text-slate-200 max-w-[150px]"
                >
                    {financialSimulations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
            </div>
            
            <p className="text-xs text-slate-400 mb-4">
                Esta es la cantidad que necesitas tener invertida para que el 4% de rendimiento anual cubra tu estilo de vida futuro.
            </p>

            <div className="space-y-4">
                <div className="flex justify-between items-end">
                    <div>
                        <p className="text-xs text-slate-400 uppercase">Ahorrado (Portfolio)</p>
                        <p className="text-3xl font-bold text-secondary">
                            {new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(fireData.current)}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-slate-400 uppercase">Meta (FIRE Number)</p>
                        <p className="text-xl font-semibold text-white">
                            {new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(fireData.target)}
                        </p>
                    </div>
                </div>

                <div>
                    <div className="flex justify-between text-xs mb-1">
                        <span className="text-primary font-bold">{fireData.progress.toFixed(2)}%</span>
                    </div>
                    <ProgressBar value={Math.min(fireData.progress, 100)} colorClass="bg-gradient-to-r from-secondary to-primary" />
                </div>

                <Button className="w-full mt-2" onClick={() => setIsAddModalOpen(true)}>
                    <IconPlus className="w-4 h-4 mr-2" /> Añadir Aportación
                </Button>
            </div>

            <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Añadir al Portfolio FIRE">
                <form onSubmit={handleAddContribution} className="space-y-4">
                    <p className="text-sm text-slate-400">
                        Esta cantidad se sumará a tu progreso en la simulación <strong>{activeSimulation?.name}</strong>. 
                        No afecta a tu contabilidad general.
                    </p>
                    <Input 
                        label="Cantidad a aportar (€)" 
                        type="number" 
                        step="0.01" 
                        value={contributionAmount} 
                        onChange={(e) => setContributionAmount(e.target.value)} 
                        autoFocus
                        required
                    />
                    <div className="flex justify-end pt-2">
                        <Button type="submit">Confirmar</Button>
                    </div>
                </form>
            </Modal>
        </Card>
    );
};


// Map widget types to components and metadata
// FIX: Add the missing 'ACHIEVEMENTS' widget to satisfy the Record type.
const WIDGET_DEFINITIONS: Record<WidgetType, { component: React.FC, name: string, defaultCols: number }> = {
    [WidgetType.FINANCIAL_SUMMARY]: { component: ComprehensiveFinancialSummaryWidget, name: "Resumen Financiero", defaultCols: 3 },
    [WidgetType.EXPENSE_DISTRIBUTION]: { component: ExpenseDistributionWidget, name: "Distribución de Gastos (Mes)", defaultCols: 3 },
    [WidgetType.AI_SUMMARY]: { component: AIFinancialSummaryWidget, name: "Resumen IA", defaultCols: 2 },
    [WidgetType.ALERTS]: { component: AlertsWidget, name: "Alertas Próximas", defaultCols: 1 },
    [WidgetType.GOALS]: { component: GoalsWidget, name: "Metas Financieras", defaultCols: 1 },
    [WidgetType.SAVINGS_SUMMARY]: { component: SavingsSummaryWidget, name: "Resumen de Ahorro", defaultCols: 1 },
    [WidgetType.MONTHLY_SUMMARY]: { component: MonthlySummaryWidget, name: "Resumen Mensual", defaultCols: 3 },
    [WidgetType.ANNUAL_PAYMENTS]: { component: AnnualPaymentsWidget, name: "Próximos Pagos Anuales", defaultCols: 3 },
    [WidgetType.ACHIEVEMENTS]: { component: AchievementsWidget, name: "Logros", defaultCols: 1 },
    [WidgetType.FIRE_TRACKER]: { component: FIRETrackerWidget, name: "Rastreador FIRE (4%)", defaultCols: 1 },
};

const ALL_WIDGET_TYPES = Object.keys(WIDGET_DEFINITIONS) as WidgetType[];

// --- CONFIG MODALS ---

const AVAILABLE_SHORTCUTS = [
  ...NAV_ITEMS.filter(item => item.type !== 'divider' && item.href),
  { href: '/accounting?view=monthly', label: 'Contabilidad (Mensual)', icon: NAV_ITEMS.find(i=>i.label==='Contabilidad')!.icon},
  { href: '/accounting?view=annual', label: 'Contabilidad (Anual)', icon: NAV_ITEMS.find(i=>i.label==='Contabilidad')!.icon},
  { href: '/credits?view=loans', label: 'Préstamos', icon: NAV_ITEMS.find(i=>i.label==='Créditos')!.icon},
  { href: '/receipts?view=invoice', label: 'Facturas', icon: NAV_ITEMS.find(i=>i.label==='Recibos')!.icon},
  { href: '/insurance?view=list', label: 'Seguros (Lista)', icon: NAV_ITEMS.find(i=>i.label==='Seguros')!.icon},
];

const ShortcutsConfigModal: React.FC<{ isOpen: boolean; onClose: () => void; }> = ({ isOpen, onClose }) => {
    const { dashboardShortcuts, updateDashboardShortcuts } = useApp();
    const [selected, setSelected] = useState<string[]>([]);

    useEffect(() => { if (isOpen) setSelected(dashboardShortcuts); }, [dashboardShortcuts, isOpen]);

    const handleToggle = (href: string) => setSelected(prev => prev.includes(href) ? prev.filter(s => s !== href) : [...prev, href]);
    const handleSave = () => { updateDashboardShortcuts(selected); onClose(); };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Configurar Accesos Directos">
            <p className="text-slate-400 mb-4">Selecciona las secciones (y sub-secciones) a las que quieres acceder rápidamente.</p>
            <div className="max-h-96 overflow-y-auto space-y-2 p-2 rounded-md bg-slate-900 border border-slate-700">
                {AVAILABLE_SHORTCUTS.map(item => (
                    <label key={item.href} className="flex items-center gap-3 p-3 bg-slate-700 rounded-md cursor-pointer hover:bg-slate-600">
                        <input type="checkbox" className="h-5 w-5 rounded bg-slate-800 text-primary focus:ring-primary" checked={selected.includes(item.href!)} onChange={() => handleToggle(item.href!)} />
                        <item.icon className="w-6 h-6 text-slate-300" />
                        <span className="font-semibold text-slate-200">{item.label}</span>
                    </label>
                ))}
            </div>
            <div className="flex justify-end gap-4 mt-6">
                <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button variant="primary" onClick={handleSave}>Guardar</Button>
            </div>
        </Modal>
    );
};

const WidgetsConfigModal: React.FC<{ isOpen: boolean; onClose: () => void; }> = ({ isOpen, onClose }) => {
    const { dashboardWidgets, updateDashboardWidgets } = useApp();
    const [activeWidgets, setActiveWidgets] = useState<WidgetType[]>([]);

    useEffect(() => { if (isOpen) setActiveWidgets(dashboardWidgets); }, [dashboardWidgets, isOpen]);

    const handleAdd = (widget: WidgetType) => {
        setActiveWidgets(prev => [...prev, widget]);
    };

    const handleRemove = (widget: WidgetType) => {
        setActiveWidgets(prev => prev.filter(w => w !== widget));
    };

    const handleMove = (index: number, direction: 'up' | 'down') => {
        const newOrder = [...activeWidgets];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex >= 0 && targetIndex < newOrder.length) {
            [newOrder[index], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[index]];
            setActiveWidgets(newOrder);
        }
    };

    const handleSave = () => { updateDashboardWidgets(activeWidgets); onClose(); };

    const availableWidgets = ALL_WIDGET_TYPES.filter(w => !activeWidgets.includes(w));

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Configurar Widgets" size="lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <h3 className="font-bold text-slate-200 mb-3">Widgets Visibles (Orden)</h3>
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                        {activeWidgets.map((widgetType, index) => (
                            <div key={widgetType} className="flex items-center justify-between p-3 bg-slate-700 rounded-md border border-slate-600">
                                <span className="font-semibold text-white truncate mr-2">{WIDGET_DEFINITIONS[widgetType].name}</span>
                                <div className="flex items-center gap-1">
                                    <button 
                                        onClick={() => handleMove(index, 'up')} 
                                        disabled={index === 0} 
                                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                                    >
                                        <IconArrowUp className="w-4 h-4"/>
                                    </button>
                                    <button 
                                        onClick={() => handleMove(index, 'down')} 
                                        disabled={index === activeWidgets.length - 1} 
                                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                                    >
                                        <IconArrowDown className="w-4 h-4"/>
                                    </button>
                                    <button 
                                        onClick={() => handleRemove(widgetType)} 
                                        className="p-1 text-slate-400 hover:text-danger ml-1 transition-colors"
                                        title="Ocultar Widget"
                                    >
                                        <IconX className="w-4 h-4"/>
                                    </button>
                                </div>
                            </div>
                        ))}
                        {activeWidgets.length === 0 && (
                            <p className="text-slate-500 text-sm italic p-2">No hay widgets activos.</p>
                        )}
                    </div>
                </div>

                <div>
                    <h3 className="font-bold text-slate-200 mb-3">Widgets Ocultos</h3>
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                        {availableWidgets.map(widgetType => (
                            <div key={widgetType} className="flex items-center justify-between p-3 bg-slate-800 rounded-md border border-slate-700 opacity-80 hover:opacity-100 transition-opacity">
                                <span className="text-slate-300 text-sm">{WIDGET_DEFINITIONS[widgetType].name}</span>
                                <button 
                                    onClick={() => handleAdd(widgetType)} 
                                    className="p-1.5 bg-primary/20 text-primary hover:bg-primary hover:text-black rounded transition-colors"
                                    title="Mostrar Widget"
                                >
                                    <IconPlus className="w-4 h-4"/>
                                </button>
                            </div>
                        ))}
                        {availableWidgets.length === 0 && (
                            <p className="text-slate-500 text-sm italic p-2">Todos los widgets están visibles.</p>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex justify-end gap-4 mt-6 pt-4 border-t border-slate-700">
                <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button variant="primary" onClick={handleSave}>Guardar Configuración</Button>
            </div>
        </Modal>
    );
};

// --- MAIN DASHBOARD PAGE ---
const DashboardPage: React.FC = () => {
    const { activeView, activeViewTarget, dashboardShortcuts, dashboardWidgets } = useApp();
    const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
    const [isWidgetsModalOpen, setIsWidgetsModalOpen] = useState(false);

    const title = `Dashboard de ${activeViewTarget?.name || 'Usuario'}`;
    const canConfigure = activeView.type === 'user';
    
    const shortcutItems = useMemo(() => dashboardShortcuts
        .map(href => AVAILABLE_SHORTCUTS.find(item => item.href === href))
        .filter(Boolean), [dashboardShortcuts]);

    const renderWidgets = () => {
        // Map over the dashboardWidgets array directly to preserve the saved order
        const widgetsToRender = dashboardWidgets
            .map(type => WIDGET_DEFINITIONS[type])
            .filter(Boolean); // Filter out any undefined definitions

        if (widgetsToRender.length === 0) {
            return (
                <Card className="text-center py-12 lg:col-span-3">
                    <p className="text-slate-400">No hay widgets activos.</p>
                    <Button onClick={() => setIsWidgetsModalOpen(true)} className="mt-4">Configurar Widgets</Button>
                </Card>
            )
        }
        
        return widgetsToRender.map((widgetDef) => {
             const WidgetComponent = widgetDef.component;
             const colSpanClass = {
                1: 'lg:col-span-1',
                2: 'lg:col-span-2',
                3: 'lg:col-span-3',
             }[widgetDef.defaultCols] || 'lg:col-span-3';
             
             return <div key={widgetDef.name} className={colSpanClass}><WidgetComponent /></div>;
        });
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap gap-4 justify-between items-center">
                <h1 className="text-3xl font-bold text-white">{title}</h1>
                {canConfigure && (
                    <div className="flex gap-2">
                         <Button variant="ghost" onClick={() => setIsShortcutsModalOpen(true)}>
                            <IconLayout className="w-5 h-5 mr-2"/>
                            Accesos Directos
                        </Button>
                        <Button variant="ghost" onClick={() => setIsWidgetsModalOpen(true)}>
                            <IconLayout className="w-5 h-5 mr-2"/>
                            Widgets
                        </Button>
                    </div>
                )}
            </div>
            
            {shortcutItems.length > 0 && (
                 <div className="flex flex-wrap gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                    {shortcutItems.map(item => item && (
                        <NavLink key={item.href} to={item.href!} className="flex items-center gap-2 bg-slate-700 hover:bg-primary hover:text-black text-sm font-semibold px-4 py-2 rounded-full transition-colors">
                            <item.icon className="w-4 h-4" />
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </div>
            )}
            
            <div className="my-6">
                 <CurrentMonthTrendsWidget />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {renderWidgets()}
            </div>

            {canConfigure && (
                <>
                    <ShortcutsConfigModal isOpen={isShortcutsModalOpen} onClose={() => setIsShortcutsModalOpen(false)} />
                    <WidgetsConfigModal isOpen={isWidgetsModalOpen} onClose={() => setIsWidgetsModalOpen(false)} />
                </>
            )}
        </div>
    );
};

export default DashboardPage;