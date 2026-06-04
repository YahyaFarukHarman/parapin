import { useEffect, useMemo, useState } from 'react'
import { useSettingsStore } from '@/stores/settings-store'
import { useTransactionStore } from '@/stores/transaction-store'
import {
  AlertTriangleIcon,
  BarChart3Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LightbulbIcon,
  PencilIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  XAxis,
  YAxis
} from 'recharts'
import { toast } from 'sonner'

import { analyzeBudget } from '@/lib/ai'
import { DEFAULT_CATEGORIES, ROUTES } from '@/lib/constants'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent
} from '@/components/ui/chart'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'

const typeItems = [
  { label: 'Gider', value: 'gider' },
  { label: 'Gelir', value: 'gelir' }
]

function getCategoryItems(type) {
  const cats =
    type === 'gelir' ? DEFAULT_CATEGORIES.income : DEFAULT_CATEGORIES.expense
  return cats.map((c) => ({ label: c.label, value: c.label }))
}

const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
]

const PIE_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#84cc16'
]

function formatAmount(value) {
  return value.toLocaleString('tr-TR') + ' TL'
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const transactions = useTransactionStore((s) => s.transactions)
  const loadTransactions = useTransactionStore((s) => s.loadTransactions)
  const updateTransaction = useTransactionStore((s) => s.updateTransaction)
  const deleteTransaction = useTransactionStore((s) => s.deleteTransaction)
  const budgets = useSettingsStore((s) => s.budgets)
  const apiKey = useSettingsStore((s) => s.apiKey)
  const aiBaseUrl = useSettingsStore((s) => s.aiBaseUrl)
  const aiModel = useSettingsStore((s) => s.aiModel)

  const [editingTx, setEditingTx] = useState(null)
  const [monthOffset, setMonthOffset] = useState(0)
  const [filterType, setFilterType] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [analysisResult, setAnalysisResult] = useState(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  const now = new Date()
  const selectedDate = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
    return d
  }, [monthOffset])

  const filteredTxs = useMemo(() => {
    const year = selectedDate.getFullYear()
    const month = selectedDate.getMonth()
    return transactions.filter((t) => {
      const d = new Date(t.date)
      return d.getMonth() === month && d.getFullYear() === year
    })
  }, [transactions, selectedDate])

  const allCategories = [...new Set(filteredTxs.map((t) => t.category))].sort()

  const displayTxs = useMemo(() => {
    let result = filteredTxs
    if (filterType !== 'all')
      result = result.filter((t) => t.type === filterType)
    if (filterCategory !== 'all')
      result = result.filter((t) => t.category === filterCategory)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      result = result.filter((t) => t.title.toLowerCase().includes(q))
    }
    return result
  }, [filteredTxs, filterType, filterCategory, searchQuery])

  const monthlyIncome = filteredTxs
    .filter((t) => t.type === 'gelir')
    .reduce((s, t) => s + t.amount, 0)
  const monthlyExpense = filteredTxs
    .filter((t) => t.type === 'gider')
    .reduce((s, t) => s + t.amount, 0)
  const monthKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}`
  const monthBudget = budgets?.[monthKey] ?? 0
  const remainingBudget = monthBudget - monthlyExpense
  const budgetPercent =
    monthBudget > 0 ? (monthlyExpense / monthBudget) * 100 : 0

  const categoryData = useMemo(() => {
    const groups = {}
    filteredTxs
      .filter((t) => t.type === 'gider')
      .forEach((t) => {
        groups[t.category] = (groups[t.category] || 0) + t.amount
      })
    return Object.entries(groups)
      .map(([category, amount], i) => ({
        category,
        amount,
        fill: PIE_COLORS[i % PIE_COLORS.length]
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [filteredTxs])

  const comparisonData = useMemo(
    () => [
      { name: 'Gelir', amount: monthlyIncome, fill: '#22c55e' },
      { name: 'Gider', amount: monthlyExpense, fill: '#ef4444' }
    ],
    [monthlyIncome, monthlyExpense]
  )

  const pieConfig = {
    amount: { label: 'Tutar' }
  }

  const barConfig = {
    gelir: { label: 'Gelir', color: '#22c55e' },
    gider: { label: 'Gider', color: '#ef4444' }
  }

  const handleDelete = async (id) => {
    await deleteTransaction(id)
    toast.success('İşlem silindi')
  }

  const handleEdit = async () => {
    if (!editingTx) return
    await updateTransaction(editingTx.id, {
      type: editingTx.type,
      amount: editingTx.amount,
      category: editingTx.category,
      title: editingTx.title
    })
    setEditingTx(null)
    toast.success('İşlem güncellendi')
  }

  const runAnalysis = async () => {
    if (isAnalyzing) return
    setIsAnalyzing(true)
    const result = await analyzeBudget(transactions, budgets, monthKey, {
      apiKey,
      model: aiModel,
      baseUrl: aiBaseUrl
    })
    setAnalysisResult(result)
    setIsAnalyzing(false)
  }

  const riskColor =
    analysisResult?.riskScore === 0
      ? 'bg-muted-foreground'
      : analysisResult?.riskScore <= 2
        ? 'bg-green-500'
        : analysisResult?.riskScore <= 3
          ? 'bg-amber-500'
          : 'bg-red-500'

  const isCurrentMonth = monthOffset === 0

  return (
    <div className="mx-auto max-w-4xl py-6">
      <div className="mb-6 flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMonthOffset((p) => p - 1)}
        >
          <ChevronLeftIcon className="size-4" />
        </Button>
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-semibold">
            {MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}
          </span>
          {!isCurrentMonth && (
            <Button variant="ghost" size="xs" onClick={() => setMonthOffset(0)}>
              Bu Ay
            </Button>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMonthOffset((p) => p + 1)}
          disabled={isCurrentMonth}
        >
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <TrendingUpIcon className="size-3.5 text-green-500" />
              Gelir
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-green-600">
              {formatAmount(monthlyIncome)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <TrendingDownIcon className="size-3.5 text-red-500" />
              Gider
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-red-600">
              {formatAmount(monthlyExpense)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <WalletIcon className="size-3.5 text-blue-500" />
              Kalan Bütçe
            </CardDescription>
            <CardTitle
              className={`text-2xl font-bold ${remainingBudget < 0 ? 'text-destructive' : 'text-blue-600'}`}
            >
              {formatAmount(remainingBudget)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {monthBudget > 0 && budgetPercent >= 80 && (
        <Alert
          variant={budgetPercent >= 100 ? 'destructive' : 'default'}
          className="mb-6"
        >
          <AlertTriangleIcon />
          <AlertTitle>
            {budgetPercent >= 100
              ? 'Bütçe limiti aşıldı!'
              : `Bütçe limitinin %${Math.round(budgetPercent)}'ine ulaştın`}
          </AlertTitle>
          <AlertDescription>
            {budgetPercent >= 100
              ? `Bu ay ${(monthlyExpense - monthBudget).toLocaleString('tr-TR')} TL bütçe aşımın var.`
              : `Kalan bütçen: ${formatAmount(remainingBudget)}`}
          </AlertDescription>
        </Alert>
      )}

      {filteredTxs.length > 0 && (
        <div className="mb-6 grid gap-6 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Kategori Bazında Harcama</CardTitle>
              <CardDescription>Giderlerinin kategori dağılımı</CardDescription>
            </CardHeader>
            <CardContent>
              {categoryData.length === 0 ? (
                <div className="text-muted-foreground flex h-40 items-center justify-center text-sm">
                  Bu aya ait gider yok
                </div>
              ) : (
                <ChartContainer config={pieConfig}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={40}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                  </PieChart>
                </ChartContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gelir / Gider Karşılaştırması</CardTitle>
              <CardDescription>Aylık gelir ve giderlerin</CardDescription>
            </CardHeader>
            <CardContent className="h-full">
              <ChartContainer
                config={barConfig}
                className="h-full w-full overflow-hidden"
              >
                <BarChart data={comparisonData} barSize={60}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tickMargin={16}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickMargin={43}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v
                    }
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent formatter={(v) => formatAmount(v)} />
                    }
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {monthBudget > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SparklesIcon className="size-5 text-yellow-500" />
              Bütçe Analizi
            </CardTitle>
            <CardDescription>
              AI ile harcama analizi ve risk değerlendirmesi
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!analysisResult ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <p className="text-muted-foreground text-sm">
                  Bütçe durumunu yapay zeka ile analiz et, tek seferlik
                  harcamaları tespit et ve risk puanını gör.
                </p>
                <Button onClick={runAnalysis} disabled={isAnalyzing}>
                  {isAnalyzing ? 'Analiz ediliyor...' : 'Analizi Başlat'}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex size-16 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white ${riskColor}`}
                  >
                    {analysisResult.riskScore > 0
                      ? analysisResult.riskScore
                      : '?'}
                  </div>
                  <div>
                    <p className="font-medium">{analysisResult.summary}</p>
                    <p className="text-muted-foreground mt-0.5 text-sm">
                      {analysisResult.details}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span>
                    Harcama:{' '}
                    <strong>
                      {analysisResult.totalSpent?.toLocaleString('tr-TR') ||
                        monthlyExpense.toLocaleString('tr-TR')}{' '}
                      TL
                    </strong>
                  </span>
                  <span>
                    Bütçe:{' '}
                    <strong>
                      {analysisResult.budget?.toLocaleString('tr-TR') ||
                        monthBudget.toLocaleString('tr-TR')}{' '}
                      TL
                    </strong>
                  </span>
                  {analysisResult.oneTimeTotal > 0 && (
                    <Badge variant="secondary">
                      Tek seferlik:{' '}
                      {analysisResult.oneTimeTotal.toLocaleString('tr-TR')} TL
                    </Badge>
                  )}
                </div>

                {analysisResult.oneTimeExpenses?.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-sm font-medium">
                      Tek seferlik harcamalar:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysisResult.oneTimeExpenses.map((e, i) => (
                        <Badge key={i} variant="outline">
                          {e}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {analysisResult.hasStructuralIssue && (
                  <Alert variant="destructive">
                    <AlertTriangleIcon className="size-4" />
                    <AlertTitle>Yapısal Sorun Tespit Edildi</AlertTitle>
                    <AlertDescription>
                      Tekrarlayan harcamaların ortalamın çok üzerinde.
                    </AlertDescription>
                  </Alert>
                )}

                {analysisResult.recommendation && (
                  <Alert>
                    <LightbulbIcon className="size-4" />
                    <AlertTitle>Öneri</AlertTitle>
                    <AlertDescription>
                      {analysisResult.recommendation}
                    </AlertDescription>
                  </Alert>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAnalysisResult(null)}
                >
                  Tekrar Analiz Et
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>İşlemler</CardTitle>
          <CardDescription>
            {MONTHS[selectedDate.getMonth()]} ayı işlem kayıtları
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredTxs.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <InputGroup className="w-48">
                <InputGroupInput
                  placeholder="Başlıkta ara..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </InputGroup>
              <Select
                items={[{ label: 'Tümü', value: 'all' }, ...typeItems]}
                value={filterType}
                onValueChange={(v) => setFilterType(v)}
              >
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {[{ label: 'Tümü', value: 'all' }, ...typeItems].map(
                      (item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      )
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select
                items={[
                  { label: 'Tümü', value: 'all' },
                  ...allCategories.map((c) => ({ label: c, value: c }))
                ]}
                value={filterCategory}
                onValueChange={(v) => setFilterCategory(v)}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {[
                      { label: 'Tümü', value: 'all' },
                      ...allCategories.map((c) => ({ label: c, value: c }))
                    ].map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}
          {displayTxs.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BarChart3Icon className="size-8" />
                </EmptyMedia>
                <EmptyTitle>
                  {filteredTxs.length === 0
                    ? 'Bu aya ait işlem yok'
                    : 'Eşleşen işlem bulunamadı'}
                </EmptyTitle>
                <EmptyDescription>
                  {filteredTxs.length === 0
                    ? 'Sohbet üzerinden harcama ekledikçe işlemlerin burada görünecek.'
                    : 'Filtreleri değiştirerek tekrar dene.'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => navigate(ROUTES.chat)}>
                  Harcama Ekle
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tarih</TableHead>
                  <TableHead>Tür</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Başlık</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayTxs.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-muted-foreground">
                      {tx.date}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={tx.type === 'gider' ? 'secondary' : 'default'}
                      >
                        {tx.type === 'gider' ? 'Gider' : 'Gelir'}
                      </Badge>
                    </TableCell>
                    <TableCell>{tx.category}</TableCell>
                    <TableCell className="max-w-40 truncate">
                      {tx.title}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium ${tx.type === 'gelir' ? 'text-green-600' : ''}`}
                    >
                      {formatAmount(tx.amount)}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() =>
                            setEditingTx({
                              id: tx.id,
                              type: tx.type,
                              amount: tx.amount,
                              category: tx.category,
                              title: tx.title
                            })
                          }
                        >
                          <PencilIcon className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => handleDelete(tx.id)}
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!editingTx}
        onOpenChange={(o) => {
          if (!o) setEditingTx(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>İşlemi Düzenle</DialogTitle>
            <DialogDescription>İşlem detaylarını güncelle.</DialogDescription>
          </DialogHeader>
          {editingTx && (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="edit-type">Tür</FieldLabel>
                <Select
                  items={typeItems}
                  value={editingTx.type}
                  onValueChange={(v) =>
                    setEditingTx((prev) => ({
                      ...prev,
                      type: v,
                      category: getCategoryItems(v)[0].value
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {typeItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-amount">Tutar (TL)</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="edit-amount"
                    type="number"
                    min="0"
                    value={editingTx.amount}
                    onChange={(e) =>
                      setEditingTx((prev) => ({
                        ...prev,
                        amount: Number(e.target.value)
                      }))
                    }
                  />
                </InputGroup>
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-category">Kategori</FieldLabel>
                <Select
                  items={getCategoryItems(editingTx.type)}
                  value={editingTx.category}
                  onValueChange={(v) =>
                    setEditingTx((prev) => ({ ...prev, category: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {getCategoryItems(editingTx.type).map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-title">Başlık</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="edit-title"
                    value={editingTx.title}
                    onChange={(e) =>
                      setEditingTx((prev) => ({
                        ...prev,
                        title: e.target.value
                      }))
                    }
                  />
                </InputGroup>
              </Field>
            </FieldGroup>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTx(null)}>
              İptal
            </Button>
            <Button onClick={handleEdit}>Kaydet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
