import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import type { BlueRidgeDataset, RideRecord } from '../../types/blueridge';
import { formatCurrency, formatDate, formatNumber, toDateKey } from '../../lib/format';
import { csvNumber, downloadCsv } from '../../lib/export';
import { EmptyState, SectionCard, SlideOverDrawer, StatusText } from '../ui';

type SortField =
  | 'Service_Date'
  | 'Booking_Date'
  | 'Final_Fare_USD'
  | 'Ride_ID'
  | 'Customer_Name'
  | 'Driver_Name'
  | 'Ride_Status';

const PAGE_SIZE = 15;

export function RideManagement({ dataset }: { dataset: BlueRidgeDataset }) {
  const [search, setSearch] = useState('');
  const [dateField, setDateField] = useState<'Service_Date' | 'Booking_Date'>('Service_Date');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [airportFilter, setAirportFilter] = useState('ALL');
  const [driverFilter, setDriverFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('Service_Date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedRide, setSelectedRide] = useState<RideRecord | null>(null);

  const options = useMemo(() => {
    const uniq = (arr: string[]) => [...new Set(arr.filter(Boolean))].sort();
    return {
      statuses: uniq(dataset.rides.map((r) => r.Ride_Status)),
      services: uniq(dataset.rides.map((r) => r.Service_Type)),
      cities: uniq(dataset.rides.flatMap((r) => [r.Pickup_City, r.Dropoff_City])),
      airports: uniq(dataset.rides.map((r) => r.Airport_Code)),
      drivers: uniq(dataset.rides.map((r) => r.Driver_Name)),
      payments: uniq(dataset.rides.map((r) => r.Payment_Status)),
      channels: uniq(dataset.rides.map((r) => r.Booking_Channel)),
    };
  }, [dataset.rides]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.rides
      .filter((r) => {
        if (statusFilter !== 'ALL' && r.Ride_Status !== statusFilter) return false;
        if (serviceFilter !== 'ALL' && r.Service_Type !== serviceFilter) return false;
        if (cityFilter !== 'ALL' && r.Pickup_City !== cityFilter && r.Dropoff_City !== cityFilter) return false;
        if (airportFilter !== 'ALL' && r.Airport_Code !== airportFilter) return false;
        if (driverFilter !== 'ALL' && r.Driver_Name !== driverFilter) return false;
        if (paymentFilter !== 'ALL' && r.Payment_Status !== paymentFilter) return false;
        if (channelFilter !== 'ALL' && r.Booking_Channel !== channelFilter) return false;

        const dKey = toDateKey(dateField === 'Service_Date' ? r.Service_Date : r.Booking_Date);
        if (dateFrom && dKey < dateFrom) return false;
        if (dateTo && dKey > dateTo) return false;

        if (q) {
          const hay = [
            r.Ride_ID,
            r.Customer_Name,
            r.Customer_ID,
            r.Driver_Name,
            r.Pickup_Location,
            r.Dropoff_Location,
            r.Pickup_City,
            r.Dropoff_City,
            r.Airport_Code,
            r.Vehicle,
            r.Service_Type,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'Final_Fare_USD') {
          cmp = a.Final_Fare_USD - b.Final_Fare_USD;
        } else if (sortField === 'Service_Date' || sortField === 'Booking_Date') {
          cmp = toDateKey(a[sortField]).localeCompare(toDateKey(b[sortField]));
        } else {
          cmp = String(a[sortField]).localeCompare(String(b[sortField]));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    dataset.rides,
    search,
    dateField,
    dateFrom,
    dateTo,
    statusFilter,
    serviceFilter,
    cityFilter,
    airportFilter,
    driverFilter,
    paymentFilter,
    channelFilter,
    sortField,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'Service_Date' || field === 'Booking_Date' || field === 'Final_Fare_USD' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setStatusFilter('ALL');
    setServiceFilter('ALL');
    setCityFilter('ALL');
    setAirportFilter('ALL');
    setDriverFilter('ALL');
    setPaymentFilter('ALL');
    setChannelFilter('ALL');
    setPage(1);
  };

  const hasFilters =
    search ||
    dateFrom ||
    dateTo ||
    statusFilter !== 'ALL' ||
    serviceFilter !== 'ALL' ||
    cityFilter !== 'ALL' ||
    airportFilter !== 'ALL' ||
    driverFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    channelFilter !== 'ALL';

  const handleExport = () => {
    downloadCsv(
      'blueridge-rides-filtered.csv',
      [
        'Ride_ID',
        'Booking_Date',
        'Service_Date',
        'Service_Time',
        'Customer_ID',
        'Customer_Name',
        'Service_Type',
        'Pickup_City',
        'Dropoff_City',
        'Airport_Code',
        'Driver_Name',
        'Vehicle',
        'Ride_Status',
        'Base_Fare_USD',
        'Discount_USD',
        'Final_Fare_USD',
        'Payment_Status',
        'Booking_Channel',
      ],
      filtered.map((r) => [
        r.Ride_ID,
        toDateKey(r.Booking_Date),
        toDateKey(r.Service_Date),
        r.Service_Time,
        r.Customer_ID,
        r.Customer_Name,
        r.Service_Type,
        r.Pickup_City,
        r.Dropoff_City,
        r.Airport_Code,
        r.Driver_Name,
        r.Vehicle,
        r.Ride_Status,
        csvNumber(r.Base_Fare_USD, 2),
        csvNumber(r.Discount_USD, 2),
        csvNumber(r.Final_Fare_USD, 2),
        r.Payment_Status,
        r.Booking_Channel,
      ])
    );
  };

  const linkedFeedback = useMemo(() => {
    if (!selectedRide) return [];
    return dataset.feedback.filter((f) => f.Ride_ID === selectedRide.Ride_ID);
  }, [dataset.feedback, selectedRide]);

  const linkedExpenses = useMemo(() => {
    if (!selectedRide) return [];
    return dataset.expenses.filter((e) => e.Related_Ride_ID === selectedRide.Ride_ID);
  }, [dataset.expenses, selectedRide]);

  const linkedCustomer = useMemo(() => {
    if (!selectedRide) return null;
    return dataset.customers.find((c) => c.Customer_ID === selectedRide.Customer_ID) ?? null;
  }, [dataset.customers, selectedRide]);

  const completedPaidSum = useMemo(
    () =>
      filtered
        .filter((r) => r.Ride_Status === 'Completed' && r.Payment_Status === 'Paid')
        .reduce((s, r) => s + r.Final_Fare_USD, 0),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <SectionCard
        title="Ride Filters"
        subtitle="Booking Date and Service Date are tracked separately to prevent reporting confusion"
        action={
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Reset
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-navy-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ride ID, customer, driver, route, vehicle…"
              className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-white border border-slate-200 rounded-md"
            />
          </div>

          <select
            aria-label="Date field"
            value={dateField}
            onChange={(e) => setDateField(e.target.value as 'Service_Date' | 'Booking_Date')}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="Service_Date">Filter by Service Date</option>
            <option value="Booking_Date">Filter by Booking Date</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Date from"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="text-[12px] bg-white border border-slate-200 rounded-md px-2 py-2"
            />
            <input
              type="date"
              aria-label="Date to"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="text-[12px] bg-white border border-slate-200 rounded-md px-2 py-2"
            />
          </div>

          <select
            aria-label="Ride status filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Ride Statuses</option>
            {options.statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Service type filter"
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Service Types</option>
            {options.services.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="City filter"
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Cities</option>
            {options.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Airport filter"
            value={airportFilter}
            onChange={(e) => {
              setAirportFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Airports</option>
            {options.airports.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            aria-label="Driver filter"
            value={driverFilter}
            onChange={(e) => {
              setDriverFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Drivers</option>
            {options.drivers.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            aria-label="Payment status filter"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Payment Statuses</option>
            {options.payments.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            aria-label="Booking channel filter"
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value);
              setPage(1);
            }}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Booking Channels</option>
            {options.channels.map((ch) => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-600">
          <span>
            Showing <strong className="text-navy-900 tabular-nums">{formatNumber(filtered.length)}</strong> of{' '}
            <strong className="text-navy-900 tabular-nums">{formatNumber(dataset.rides.length)}</strong> bookings
          </span>
          <span className="tabular-nums">
            Completed Paid Revenue in selection:{' '}
            <strong className="text-navy-900 font-mono">{formatCurrency(completedPaidSum)}</strong>
          </span>
        </div>
      </SectionCard>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {pageRows.length === 0 ? (
          <EmptyState
            title="No rides match your filters"
            description="Try broadening the date range or clearing one or more filter selections."
            actionLabel="Reset all filters"
            onAction={resetFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] min-w-[980px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                  <tr>
                    {[
                      { key: 'Ride_ID' as SortField, label: 'Ride ID' },
                      { key: 'Booking_Date' as SortField, label: 'Booking Date' },
                      { key: 'Service_Date' as SortField, label: 'Service Date' },
                      { key: 'Customer_Name' as SortField, label: 'Customer' },
                    ].map((col) => (
                      <th key={col.key} className="py-2.5 px-3 font-medium">
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                        >
                          {col.label} <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-medium">Route</th>
                    <th className="py-2.5 px-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('Driver_Name')}
                        className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                      >
                        Driver / Vehicle <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('Ride_Status')}
                        className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                      >
                        Ride Status <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('Final_Fare_USD')}
                        className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                      >
                        Final Fare <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((r) => (
                    <tr
                      key={r.Ride_ID}
                      onClick={() => setSelectedRide(r)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-[12px] text-navy-700 font-medium whitespace-nowrap">
                        {r.Ride_ID}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11.5px] text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDate(r.Booking_Date)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11.5px] text-navy-900 tabular-nums whitespace-nowrap">
                        {formatDate(r.Service_Date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-navy-900 whitespace-nowrap">{r.Customer_Name}</div>
                        <div className="text-[11px] text-slate-500">{r.Service_Type}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[210px]">
                        <div className="truncate text-slate-800">
                          {r.Pickup_City} → {r.Dropoff_City}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {r.Airport_Code ? `${r.Airport_Code} · ` : ''}
                          {r.Booking_Channel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-800 whitespace-nowrap">{r.Driver_Name}</div>
                        <div className="text-[11px] text-slate-500 whitespace-nowrap">{r.Vehicle}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusText status={r.Ride_Status} />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusText status={r.Payment_Status} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-navy-900 whitespace-nowrap">
                        {formatCurrency(r.Final_Fare_USD)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-[12px] text-slate-600 bg-slate-50/50">
              <span className="tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-white rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-white rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <SlideOverDrawer
        open={Boolean(selectedRide)}
        title={selectedRide ? `Ride ${selectedRide.Ride_ID}` : ''}
        subtitle={
          selectedRide
            ? `${selectedRide.Service_Type} · ${selectedRide.Data_Classification || 'SIMULATED'}`
            : ''
        }
        onClose={() => setSelectedRide(null)}
      >
        {selectedRide && (
          <div className="space-y-6 text-[13px]">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="text-[11.5px] text-slate-500">Ride Status</div>
                <div className="mt-0.5"><StatusText status={selectedRide.Ride_Status} /></div>
              </div>
              <div>
                <div className="text-[11.5px] text-slate-500">Payment Status</div>
                <div className="mt-0.5"><StatusText status={selectedRide.Payment_Status} /></div>
              </div>
              <div>
                <div className="text-[11.5px] text-slate-500">Booking Date</div>
                <div className="font-mono text-navy-900 mt-0.5">{formatDate(selectedRide.Booking_Date)}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-slate-500">Service Date & Time</div>
                <div className="font-mono text-navy-900 mt-0.5">
                  {formatDate(selectedRide.Service_Date)} · {selectedRide.Service_Time || '—'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">Trip Details</h4>
              <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4">
                <div>
                  <dt className="text-[11.5px] text-slate-500">Pickup</dt>
                  <dd className="text-navy-900 font-medium">{selectedRide.Pickup_Location}</dd>
                  <dd className="text-[11.5px] text-slate-500">{selectedRide.Pickup_City}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">Drop-off</dt>
                  <dd className="text-navy-900 font-medium">{selectedRide.Dropoff_Location}</dd>
                  <dd className="text-[11.5px] text-slate-500">{selectedRide.Dropoff_City}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">County / Airport</dt>
                  <dd className="text-navy-900">
                    {selectedRide.County || '—'}
                    {selectedRide.Airport_Code ? ` · ${selectedRide.Airport_Code}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">Distance / Duration</dt>
                  <dd className="font-mono text-navy-900 tabular-nums">
                    {selectedRide.Distance_Miles.toFixed(1)} mi · {selectedRide.Duration_Hours.toFixed(1)} hrs
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-slate-200">
              <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">People & Assignment</h4>
              <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4">
                <div>
                  <dt className="text-[11.5px] text-slate-500">Customer</dt>
                  <dd className="text-navy-900 font-medium">{selectedRide.Customer_Name}</dd>
                  <dd className="text-[11.5px] text-slate-500 font-mono">
                    {selectedRide.Customer_ID}
                    {linkedCustomer ? ` · ${linkedCustomer.Customer_Tier}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">Chauffeur</dt>
                  <dd className="text-navy-900 font-medium">{selectedRide.Driver_Name}</dd>
                  <dd className="text-[11.5px] text-slate-500 font-mono">{selectedRide.Driver_ID}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">Vehicle</dt>
                  <dd className="text-navy-900">
                    {selectedRide.Vehicle} · {selectedRide.Vehicle_Class}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-slate-500">Booking Channel / Follow-Up</dt>
                  <dd className="text-navy-900">
                    {selectedRide.Booking_Channel} · Follow-Up: {selectedRide.Follow_Up_Sent || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-slate-200">
              <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">Fare Breakdown</h4>
              <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-1.5 font-mono text-[12.5px] tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">Base Fare</span>
                  <span>{formatCurrency(selectedRide.Base_Fare_USD)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">Discount</span>
                  <span className="text-slate-600">−{formatCurrency(selectedRide.Discount_USD)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-navy-900">
                  <span className="font-sans">Final Fare ({selectedRide.Payment_Method})</span>
                  <span>{formatCurrency(selectedRide.Final_Fare_USD)}</span>
                </div>
              </div>
              <p className="text-[11.5px] text-slate-500">
                {selectedRide.Ride_Status === 'Completed' && selectedRide.Payment_Status === 'Paid'
                  ? 'Counted in Completed Revenue.'
                  : selectedRide.Ride_Status === 'Cancelled' && selectedRide.Payment_Status === 'Refunded'
                    ? 'Counted in Refunded Amount — excluded from retained revenue.'
                    : `Excluded from Completed Revenue (${selectedRide.Ride_Status} / ${selectedRide.Payment_Status}).`}
              </p>
            </div>

            {linkedFeedback.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-slate-200">
                <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">
                  Linked Customer Feedback
                </h4>
                {linkedFeedback.map((fb) => (
                  <div key={fb.Feedback_ID} className="bg-slate-50 border border-slate-200 rounded-md p-3">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-mono font-medium text-navy-900">
                        Rating: {fb.Rating} / 5 · Recommend: {fb.Would_Recommend}
                      </span>
                      <span className="text-slate-500">{formatDate(fb.Feedback_Date)}</span>
                    </div>
                    <p className="text-slate-700 mt-1.5 text-[12.5px]">{fb.Review}</p>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {fb.Feedback_ID} · {fb.Feedback_Channel}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {linkedExpenses.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-slate-200">
                <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">
                  Related Expense Records
                </h4>
                {linkedExpenses.map((ex) => (
                  <div key={ex.Expense_ID} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-[12.5px]">
                    <div>
                      <div className="font-medium text-navy-900">{ex.Expense_Category}</div>
                      <div className="text-[11.5px] text-slate-500">{ex.Vendor} · {ex.Expense_ID}</div>
                    </div>
                    <div className="font-mono text-navy-900 tabular-nums">{formatCurrency(ex.Amount_USD)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
