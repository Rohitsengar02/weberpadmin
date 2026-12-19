import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

export function InflowChart({ series }: { series: { name: string; amount: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={series}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="colorFeeInflow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1463e9" stopOpacity={0.4}/>
            <stop offset="95%" stopColor="#1463e9" stopOpacity={0.02}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{fill: '#556a88', fontSize: 12, fontWeight: 600}}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tickFormatter={(val) => val >= 100000 ? `₹${(val / 100000).toFixed(1)}L` : val > 0 ? `₹${(val / 1000).toFixed(0)}k` : '₹0'}
          tick={{fill: '#556a88', fontSize: 11, fontWeight: 600}}
        />
        <RechartsTooltip
          content={({ active, payload, label }) => {
            if (active && payload && payload.length) {
              const val = Number(payload[0].value) || 0;
              const item = payload[0].payload;
              return (
                <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl border border-slate-800 text-xs space-y-1">
                  <p className="font-bold text-slate-300">{label}</p>
                  <p className="text-emerald-400 font-black text-sm">{val.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                  {item?.count ? (
                    <p className="text-[11px] text-slate-400 font-medium">{item.count} Verified Receipts</p>
                  ) : null}
                </div>
              );
            }
            return null;
          }}
        />
        <Area isAnimationActive={false}
          type="monotone"
          dataKey="amount"
          stroke="#1463e9"
          strokeWidth={3}
          fillOpacity={1}
          fill="url(#colorFeeInflow)"
          activeDot={{r: 6, strokeWidth: 0, fill: '#0a4dc1'}}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BreakdownChart({ series, kind }: {
  series: { name: string; value: number; color: string }[];
  kind: "fees" | "students";
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={series} innerRadius={68} outerRadius={92} paddingAngle={3}
          dataKey="value" stroke="none" isAnimationActive={false}>
          {series.map((entry, index) => <Cell key={index} fill={entry.color} />)}
        </Pie>
        <RechartsTooltip formatter={value => kind === "fees"
          ? [`₹${value} Lakh`, "Amount"] : [`${value} Students`, "Enrolled"]} />
      </PieChart>
    </ResponsiveContainer>
  );
}
