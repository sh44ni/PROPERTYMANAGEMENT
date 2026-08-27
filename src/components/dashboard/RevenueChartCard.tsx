'use client';

import { useState, useMemo } from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
} from 'recharts';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface ChartDataPoint {
    month: string;
    monthAr: string;
    revenue: number;
    expenses: number;
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: ReadonlyArray<{
        readonly value: number;
        readonly dataKey: string;
        readonly color: string;
    }>;
    label?: string;
    language: string;
    currencyLabel: string;
}

// Hoisted outside the component so Recharts never gets a new reference on re-render,
// which previously caused the tooltip to unmount/remount and produce visible jank.
function CustomTooltip({ active, payload, label, language, currencyLabel }: CustomTooltipProps) {
    if (active && payload && payload.length) {
        return (
            <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
                <p className="text-sm font-medium text-foreground mb-2">{label}</p>
                {payload.map((entry, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm">
                        <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-muted-foreground">
                            {entry.dataKey === 'revenue'
                                ? (language === 'ar' ? 'الإيرادات' : 'Revenue')
                                : (language === 'ar' ? 'المصروفات' : 'Expenses')
                            }:
                        </span>
                        <span className="font-medium text-foreground">
                            {(entry.value / 1000).toFixed(1)}K {currencyLabel}
                        </span>
                    </div>
                ))}
            </div>
        );
    }
    return null;
}

interface RevenueChartCardProps {
    /** Real data from the API. Shows an empty state when not provided. */
    data?: ChartDataPoint[];
}

export function RevenueChartCard({ data = [] }: RevenueChartCardProps) {
    const { language, t } = useLanguage();
    const [timeframe, setTimeframe] = useState('6m');

    const timeframes = [
        { label: language === 'ar' ? 'آخر 6 أشهر' : 'Last 6 Months', value: '6m' },
        { label: language === 'ar' ? 'السنة الماضية' : 'Last Year', value: '1y' },
        { label: t.statements.allTime, value: 'all' },
    ];

    const selectedTimeframe = timeframes.find((tf) => tf.value === timeframe);
    const currencyLabel = language === 'ar' ? 'ر.ع' : 'OMR';

    const formatYAxis = (value: number) => `${(value / 1000).toFixed(0)}K`;

    // Re-derive display data only when the source data or language changes.
    const displayData = useMemo(
        () => data.map(d => ({
            ...d,
            displayMonth: language === 'ar' ? d.monthAr : d.month,
        })),
        [data, language],
    );

    // Stable tooltip content element — built once per language/currency change.
    // We pass a pre-bound element (not a function) which is what Recharts expects
    // for its `content` prop and avoids re-mounting on every parent render.
    const tooltipContent = useMemo(
        () => <CustomTooltip language={language} currencyLabel={currencyLabel} />,
        [language, currencyLabel],
    );

    return (
        <Card className="p-5 shadow-sm border-0">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-base font-semibold text-foreground">
                    {language === 'ar' ? 'الإيرادات مقابل المصروفات' : 'Revenue vs Expenses'}
                </h3>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-8 gap-1">
                            {selectedTimeframe?.label}
                            <ChevronDown className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {timeframes.map((tf) => (
                            <DropdownMenuItem
                                key={tf.value}
                                onClick={() => setTimeframe(tf.value)}
                                className="cursor-pointer"
                            >
                                {tf.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {/* Chart — show empty state instead of stale/fake data */}
            {displayData.length === 0 ? (
                <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">
                    {language === 'ar' ? 'لا توجد بيانات متاحة' : 'No data available'}
                </div>
            ) : (
                <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={displayData}
                            margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                        >
                            <defs>
                                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#cea26e" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#cea26e" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#6b7280" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#6b7280" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                            <XAxis
                                dataKey="displayMonth"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                                tickFormatter={formatYAxis}
                            />
                            <Tooltip content={tooltipContent} />
                            <Legend
                                verticalAlign="bottom"
                                height={36}
                                iconType="circle"
                                iconSize={8}
                                formatter={(value: string) => (
                                    <span className="text-sm text-muted-foreground ml-1">
                                        {value === 'revenue'
                                            ? (language === 'ar' ? 'الإيرادات' : 'Revenue')
                                            : (language === 'ar' ? 'المصروفات' : 'Expenses')
                                        }
                                    </span>
                                )}
                            />
                            <Area
                                type="monotone"
                                dataKey="revenue"
                                stroke="#cea26e"
                                strokeWidth={2}
                                fillOpacity={1}
                                fill="url(#colorRevenue)"
                            />
                            <Area
                                type="monotone"
                                dataKey="expenses"
                                stroke="#6b7280"
                                strokeWidth={2}
                                fillOpacity={1}
                                fill="url(#colorExpenses)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </Card>
    );
}
