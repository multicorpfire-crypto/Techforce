import { useState } from "react";
import { useGetProfitabilitySummary, useGetShopCalculator } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

export function ManagerProfitability() {
  const { data: profit, isLoading: loadingProfit } = useGetProfitabilitySummary();
  const { data: shopCalculator, isLoading: loadingShop } = useGetShopCalculator();

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Financial Analysis</h1>
      </div>

      <Tabs defaultValue="pl" className="flex-1 flex flex-col">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="pl" className="font-mono uppercase">P&L Engine</TabsTrigger>
          <TabsTrigger value="shop" className="font-mono uppercase">Shop Calculator</TabsTrigger>
        </TabsList>
        
        <TabsContent value="pl" className="flex-1 mt-4">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle>Per-Employee Profit & Loss</CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-auto">
              {loadingProfit ? (
                <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/50 sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="font-mono uppercase text-xs">Employee</TableHead>
                      <TableHead className="font-mono uppercase text-xs">Cert</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Base Salary</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Burden Rate</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Revenue</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Profit</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Margin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {profit?.map((row) => (
                      <TableRow key={row.employeeId} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="uppercase text-xs">{row.certType}</TableCell>
                        <TableCell className="text-right font-mono">${Math.round(row.salary).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">${Math.round(row.burdenRate).toLocaleString()}/day</TableCell>
                        <TableCell className="text-right font-mono text-primary">${Math.round(row.revenue).toLocaleString()}</TableCell>
                        <TableCell className={`text-right font-mono ${row.profit >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                          ${Math.round(row.profit).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right font-mono">{Math.round(row.margin)}%</TableCell>
                      </TableRow>
                    ))}
                    {!profit?.length && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground font-mono text-sm">
                          Insufficient data for analysis.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shop" className="flex-1 mt-4">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle>Shop Day Allowances</CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-auto">
              {loadingShop ? (
                <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/50 sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="font-mono uppercase text-xs">Employee</TableHead>
                      <TableHead className="font-mono uppercase text-xs">Cert</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-center">Allowed</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-center">Used</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-center">Remaining</TableHead>
                      <TableHead className="font-mono uppercase text-xs text-right">Burden/Day</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shopCalculator?.map((row) => (
                      <TableRow key={row.employeeId} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="uppercase text-xs">{row.certType}</TableCell>
                        <TableCell className="text-center font-mono">{row.shopDaysAllowed}</TableCell>
                        <TableCell className="text-center font-mono">{row.shopDaysUsed}</TableCell>
                        <TableCell className={`text-center font-mono ${row.shopDaysRemaining <= 0 ? 'text-destructive font-bold' : ''}`}>
                          {row.shopDaysRemaining}
                        </TableCell>
                        <TableCell className="text-right font-mono">${Math.round(row.burdenPerDay).toLocaleString()}/day</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
