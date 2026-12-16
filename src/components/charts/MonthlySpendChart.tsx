import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCompactINR, formatINR } from '@/utils/formatters';

export interface MonthlySpendPoint {
  month: string;
  material: number;
  labour: number;
  transport: number;
  other: number;
}

export function MonthlySpendChart({ data }: { data: MonthlySpendPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Expenditure Breakdown</CardTitle>
        <CardDescription>Material, labour, transport & miscellaneous spend (INR)</CardDescription>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No expenditure data recorded yet.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                formatter={(value: number) => formatINR(value)}
                contentStyle={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--line)',
                  borderRadius: '10px',
                  color: 'var(--ink)',
                }}
              />
              <Bar dataKey="material" name="Materials" stackId="a" fill="#ff7518" radius={[0, 0, 0, 0]} />
              <Bar dataKey="labour" name="Labour" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} />
              <Bar dataKey="transport" name="Transport" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} />
              <Bar dataKey="other" name="Additional" stackId="a" fill="#6b7684" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
