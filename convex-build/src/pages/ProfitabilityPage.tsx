import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { TrendingUp, AlertTriangle, DollarSign } from "lucide-react";
import { formatCurrency } from "../lib/utils";

export function ProfitabilityPage() {
  const roi = (useQuery(api.dashboard.employeeROI) ?? []) as any[];
  const leaks = (useQuery(api.dashboard.profitLeaks) ?? []) as any[];
  const byService = (useQuery(api.dashboard.revenueByService) ?? []) as any[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><TrendingUp className="size-6" /> P&L Engine</h1>
        <p className="text-sm text-gray-500">Profit & loss analysis for Multicorp Fire Protection Services</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {byService.map((s: any) => (
          <div key={s.serviceType} className="bg-white rounded-xl border p-5">
            <p className="text-xs text-gray-500 mb-1">{s.serviceType}</p>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(s.revenue)}</p>
            <p className="text-xs text-gray-400 mt-1">{s.jobCount} jobs · avg {formatCurrency(s.avgRevenue)}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center gap-2"><DollarSign className="size-4 text-green-600" /><h2 className="font-semibold">Employee ROI</h2></div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Employee</th>
              <th className="px-4 py-3 text-right">Revenue</th>
              <th className="px-4 py-3 text-right">Burden Cost</th>
              <th className="px-4 py-3 text-right">Gross Profit</th>
              <th className="px-4 py-3 text-right">Margin</th>
              <th className="px-4 py-3 text-center">Utilization</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {roi.map((row: any) => (
              <tr key={row.employeeId} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{row.name}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(row.revenue)}</td>
                <td className="px-4 py-3 text-right text-gray-500">{formatCurrency(row.burdenCost)}</td>
                <td className={`px-4 py-3 text-right font-medium ${row.grossProfit >= 0 ? "text-green-700" : "text-red-600"}`}>{formatCurrency(row.grossProfit)}</td>
                <td className="px-4 py-3 text-right">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${row.margin >= 40 ? "bg-green-100 text-green-700" : row.margin >= 20 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                    {row.margin.toFixed(1)}%
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <div className="w-20 bg-gray-200 rounded-full h-1.5"><div className="bg-red-500 h-1.5 rounded-full" style={{width:`${Math.min(row.utilization,100)}%`}} /></div>
                    <span className="text-xs text-gray-500">{row.utilization}%</span>
                  </div>
                </td>
              </tr>
            ))}
            {roi.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No data yet — add jobs to see ROI</td></tr>}
          </tbody>
        </table>
      </div>

      {leaks.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center gap-2"><AlertTriangle className="size-4 text-amber-500" /><h2 className="font-semibold">Profit Leaks</h2></div>
          <div className="divide-y">
            {leaks.map((leak: any, i: number) => (
              <div key={i} className="px-5 py-4 flex items-start gap-3">
                <AlertTriangle className="size-4 text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium">{leak.title}</p>
                  <p className="text-xs text-gray-500">{leak.description}</p>
                  {leak.impact && <p className="text-xs font-medium text-red-600 mt-1">Impact: {formatCurrency(leak.impact)}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
