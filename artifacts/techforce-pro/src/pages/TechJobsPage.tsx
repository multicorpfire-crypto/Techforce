import { useState, useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Briefcase, MapPin, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { statusColor } from "@/lib/utils";

export function TechJobsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const allJobs   = (useQuery(api.jobs.list, {})     ?? []) as any[];
  const employees = (useQuery(api.employees.list)    ?? []) as any[];

  const myEmployee = useMemo(() => {
    if (!user?.name) return null;
    return employees.find((e: any) =>
      e.name.toLowerCase() === (user.name ?? "").toLowerCase()
    ) ?? null;
  }, [employees, user?.name]);

  const myJobs = useMemo(() => {
    if (!myEmployee) return [];
    return allJobs.filter(
      (j: any) => String(j.employeeId) === String(myEmployee._id)
    );
  }, [allJobs, myEmployee]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myJobs;
    return myJobs.filter((j: any) =>
      (j.customerName    ?? "").toLowerCase().includes(q) ||
      (j.customerAddress ?? "").toLowerCase().includes(q) ||
      (j.locationName    ?? "").toLowerCase().includes(q) ||
      (j.serviceType     ?? "").toLowerCase().replace(/_/g, " ").includes(q)
    );
  }, [myJobs, search]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="size-6" /> My Jobs
          </h1>
          <p className="text-sm text-gray-500">
            {search.trim()
              ? `${filtered.length} of ${myJobs.length} jobs`
              : `${myJobs.length} jobs assigned to you`}
          </p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, address, location, zip…"
          className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Customer</th>
              <th className="px-4 py-3 text-left">Location</th>
              <th className="px-4 py-3 text-left">Service</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-12 text-gray-400">
                  {myJobs.length === 0
                    ? "No jobs assigned to you yet"
                    : "No results match your search"}
                </td>
              </tr>
            )}
            {filtered.map((job: any) => (
              <tr
                key={job._id}
                className="hover:bg-gray-50 cursor-pointer"
                onClick={() => navigate(`/jobs/${job._id}`)}
              >
                <td className="px-4 py-3 font-medium">{job.customerName}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {job.locationName ? (
                    <span className="flex items-center gap-1">
                      <MapPin className="size-3 shrink-0" />
                      {job.locationName}
                    </span>
                  ) : job.customerAddress ? (
                    <span className="text-gray-400 truncate max-w-[160px] block">
                      {job.customerAddress}
                    </span>
                  ) : (
                    <span className="text-gray-300">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {job.serviceType.replace(/_/g, " ")}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {job.scheduledDate ?? "—"}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(job.status)}`}
                  >
                    {job.status.replace(/_/g, " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
