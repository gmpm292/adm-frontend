import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Message } from "primereact/message";
import { SelectButton } from "primereact/selectbutton";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import {
  LoadingScreen,
  NoData,
  PageHeader,
  StatCard,
} from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { ChartCard } from "../components/ChartCard";
import { getAxis, getBaseChartOptions, getChartColors } from "../chartTheme";
import {
  formatChange,
  formatCompact,
  formatMoney,
  formatNumber,
  toCalendarDay,
} from "../format";
import {
  GENERATE_WEALTH_SNAPSHOTS,
  WEALTH_CURRENT,
  WEALTH_HISTORY,
  WEALTH_PLACES,
} from "../graphql/wealth";

const USD = "USD";
const CUP = "CUP";

const PERIODS = [
  { label: "30 días", value: "30d" },
  { label: "90 días", value: "90d" },
  { label: "Este año", value: "year" },
  { label: "12 meses", value: "12m" },
];

/** Hasta este número de días la evolución va por día; después, por semana. */
const MAX_DAILY_DAYS = 92;

const getPeriodRange = (period) => {
  const today = new Date();
  switch (period) {
    case "90d":
      return [subDays(today, 89), today];
    case "year":
      return [startOfYear(today), today];
    case "12m":
      return [subDays(subMonths(today, 12), -1), today];
    default:
      return [subDays(today, 29), today];
  }
};

/** "+12,5 %" o "—" si no hay con qué comparar */
const percentOrDash = (value) => (value === null ? "—" : formatChange(value));

/** Cuánto supera el precio de venta al costo, en % del costo */
const markup = (value) =>
  value.costUsd > 0 ? (value.marginUsd / value.costUsd) * 100 : null;

const formatDay = (date) =>
  format(parseISO(date), "d MMM yyyy", { locale: es });

/**
 * Patrimonio: cuánto dinero hay invertido en inventario, en USD, por empresa
 * y oficina, y cómo crece según la foto que se guarda cada noche.
 */
export function Wealth() {
  const toast = useRef(null);
  const [businessId, setBusinessId] = useState(null);
  const [officeId, setOfficeId] = useState(null);
  const [period, setPeriod] = useState("90d");
  const [rebuildOpen, setRebuildOpen] = useState(false);

  const { data: placesData } = useQuery(WEALTH_PLACES, {
    variables: { options: { skip: 0, take: null } },
  });
  const businesses = placesData?.businesses?.data ?? [];
  const offices = useMemo(() => {
    const all = placesData?.offices?.data ?? [];
    return businessId
      ? all.filter((office) => office.business?.id === businessId)
      : all;
  }, [placesData, businessId]);

  const filter = { businessId, officeId };

  const current = useQuery(WEALTH_CURRENT, {
    variables: { input: filter },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });

  const historyInput = useMemo(() => {
    const [from, to] = getPeriodRange(period);
    return {
      businessId,
      officeId,
      dateFrom: toCalendarDay(from),
      dateTo: toCalendarDay(to),
      granularity:
        differenceInCalendarDays(to, from) + 1 > MAX_DAILY_DAYS
          ? "WEEK"
          : "DAY",
    };
  }, [period, businessId, officeId]);

  const history = useQuery(WEALTH_HISTORY, {
    variables: { input: historyInput },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });

  const wealth = (current.data ?? current.previousData)?.wealthCurrent;
  const { points = [], growth = null } =
    (history.data ?? history.previousData)?.wealthHistory ?? {};
  const loading = current.loading || history.loading;

  const chart = useMemo(() => {
    const colors = getChartColors();
    const spansYears =
      points.length > 1 &&
      points[0].date.slice(0, 4) !== points[points.length - 1].date.slice(0, 4);
    // Los tramos que llegan a un punto estimado van en línea discontinua.
    const segment = {
      borderDash: (ctx) =>
        points[ctx.p1DataIndex]?.estimated ? [6, 4] : undefined,
    };
    return {
      data: {
        labels: points.map((point) =>
          format(parseISO(point.date), spansYears ? "d MMM yy" : "d MMM", {
            locale: es,
          })
        ),
        datasets: [
          {
            label: "Al costo",
            data: points.map((point) => point.costUsd),
            borderColor: colors.primary,
            backgroundColor: colors.area,
            pointBackgroundColor: colors.primary,
            pointRadius: points.length > 45 ? 0 : 3,
            fill: true,
            tension: 0.3,
            segment,
          },
          {
            label: "A precio de venta",
            data: points.map((point) => point.saleUsd),
            borderColor: colors.series[2],
            pointBackgroundColor: colors.series[2],
            pointRadius: points.length > 45 ? 0 : 3,
            tension: 0.3,
            segment,
          },
        ],
      },
      options: {
        ...getBaseChartOptions(colors),
        plugins: {
          ...getBaseChartOptions(colors).plugins,
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${formatMoney(ctx.parsed.y, USD)}${
                  points[ctx.dataIndex]?.estimated ? " (estimado)" : ""
                }`,
            },
          },
        },
        scales: {
          x: getAxis(colors, { grid: false }),
          y: {
            ...getAxis(colors, { format: (value) => formatCompact(value) }),
            beginAtZero: true,
          },
        },
      },
    };
  }, [points]);

  const refresh = () => {
    current.refetch();
    history.refetch();
  };

  const header = (
    <PageHeader
      title="Patrimonio"
      subtitle="Dinero invertido en inventario y cómo crece, en USD."
    >
      <Button
        label="Reconstruir días pasados"
        icon="pi pi-history"
        severity="secondary"
        outlined
        onClick={() => setRebuildOpen(true)}
      />
    </PageHeader>
  );

  const rebuildDialog = rebuildOpen && (
    <RebuildDialog
      onHide={() => setRebuildOpen(false)}
      onDone={(created) => {
        setRebuildOpen(false);
        toast.current?.show({
          severity: created > 0 ? "success" : "info",
          summary: "Días pasados",
          detail:
            created > 0
              ? `Se reconstruyeron ${formatNumber(created)} fotos`
              : "Esos días ya tenían foto: no se creó ninguna",
        });
        history.refetch();
      }}
    />
  );

  if (!wealth && current.loading) {
    return (
      <>
        {header}
        <LoadingScreen message="Valorando el inventario..." />
      </>
    );
  }

  if (!wealth) {
    return (
      <>
        {header}
        <Message
          severity="error"
          text={
            current.error
              ? getErrorMessage(current.error)
              : "No se pudo calcular el patrimonio"
          }
          className="w-full"
        />
        {rebuildDialog}
      </>
    );
  }

  const { total } = wealth;
  const totalMarkup = markup(total);
  const hasEstimated = points.some((point) => point.estimated);
  const growthRows = growth
    ? [
        { key: "cost", label: "Al costo", currency: USD, ...growth.cost },
        {
          key: "sale",
          label: "A precio de venta",
          currency: USD,
          ...growth.sale,
        },
        {
          key: "margin",
          label: "Margen potencial",
          currency: USD,
          ...growth.margin,
        },
        {
          key: "costCup",
          label: "Al costo, en CUP",
          currency: CUP,
          ...growth.costCup,
        },
      ]
    : [];

  return (
    <>
      <Toast ref={toast} />
      {header}

      <div className="ui-toolbar">
        <SelectButton
          value={period}
          options={PERIODS}
          onChange={(e) => setPeriod(e.value)}
          allowEmpty={false}
        />

        <div className="ui-toolbar__end">
          <Dropdown
            value={businessId}
            options={businesses}
            optionLabel="name"
            optionValue="id"
            onChange={(e) => {
              setBusinessId(e.value ?? null);
              setOfficeId(null);
            }}
            placeholder="Todas las empresas"
            showClear
          />
          <Dropdown
            value={officeId}
            options={offices}
            optionLabel="name"
            optionValue="id"
            onChange={(e) => setOfficeId(e.value ?? null)}
            placeholder="Todas las oficinas"
            emptyMessage="La empresa no tiene oficinas"
            filter={offices.length > 8}
            showClear
          />
          <span className="text-sm text-color-secondary" role="status">
            {loading
              ? "Actualizando..."
              : `Valorado a las ${new Date(wealth.computedAt).toLocaleTimeString(
                  "es-ES",
                  { hour: "2-digit", minute: "2-digit" }
                )}`}
          </span>
          <Button
            icon="pi pi-refresh"
            text
            severity="secondary"
            loading={loading}
            tooltip="Actualizar"
            tooltipOptions={{ position: "bottom" }}
            onClick={refresh}
          />
        </div>
      </div>

      {(current.error || history.error) && (
        <Message
          severity="error"
          text={`No se pudo actualizar: ${getErrorMessage(
            current.error ?? history.error
          )}. Se muestran las últimas cifras.`}
          className="w-full mb-4"
        />
      )}

      {total.unpricedProducts > 0 && (
        <Message
          severity="warn"
          text={`${
            total.unpricedProducts === 1
              ? "1 producto con existencias no se valora"
              : `${formatNumber(total.unpricedProducts)} productos con existencias no se valoran`
          }: su moneda de costo o de venta no tiene tasa de cambio en Nomencladores › Monedas.`}
          className="w-full mb-4"
        />
      )}

      <div className="grid">
        <div className="col-12 md:col-6 xl:col-3">
          <StatCard
            label="Invertido en inventario"
            icon="pi pi-box"
            value={formatMoney(total.costUsd, USD)}
            hint={`Al costo · ${formatMoney(total.costCup, CUP)}`}
          />
        </div>
        <div className="col-12 md:col-6 xl:col-3">
          <StatCard
            label="A precio de venta"
            icon="pi pi-tag"
            value={formatMoney(total.saleUsd, USD)}
            hint="Lo que entraría vendiéndolo todo"
          />
        </div>
        <div className="col-12 md:col-6 xl:col-3">
          <StatCard
            label="Margen potencial"
            icon="pi pi-chart-pie"
            value={formatMoney(total.marginUsd, USD)}
            hint={
              totalMarkup === null
                ? "Sin inventario valorado"
                : `${formatChange(totalMarkup)} sobre el costo`
            }
          />
        </div>
        <div className="col-12 md:col-6 xl:col-3">
          <StatCard
            label="Crecimiento al costo"
            icon="pi pi-chart-line"
            value={
              growth && growth.days > 0
                ? percentOrDash(growth.cost.changePercent)
                : "—"
            }
            hint={
              growth && growth.days > 0
                ? `En USD, del ${formatDay(growth.startDate)} al ${formatDay(
                    growth.endDate
                  )}. En CUP: ${percentOrDash(growth.costCup.changePercent)}`
                : "Hace falta la foto de al menos dos días del periodo"
            }
          />
        </div>

        <div className="col-12 xl:col-8">
          <ChartCard
            title="Evolución del patrimonio"
            subTitle={`${
              historyInput.granularity === "WEEK"
                ? "En USD, cierre de cada semana"
                : "En USD, cierre de cada día"
            }${
              hasEstimated
                ? ". En discontinua, días reconstruidos (con los precios y tasas del día en que se reconstruyeron)"
                : ""
            }`}
            type="line"
            data={chart.data}
            options={chart.options}
            empty={points.length === 0}
            emptyMessage="Aún no hay fotos en este periodo. Se guarda una cada noche; para ver días anteriores, pulsa «Reconstruir días pasados»."
            tall
          />
        </div>

        <div className="col-12 xl:col-4">
          <Card
            title="Crecimiento"
            subTitle="Entre el primer y el último cierre del periodo"
            className="h-full"
          >
            {!growth || growth.days === 0 ? (
              <NoData message="Hace falta la foto de al menos dos días" />
            ) : (
              <DataTable
                value={growthRows}
                dataKey="key"
                size="small"
                scrollable
              >
                <Column field="label" header="" />
                <Column
                  header="Cambio"
                  className="white-space-nowrap"
                  body={(row) => (
                    <div className="flex flex-column">
                      <span>
                        {row.change > 0 ? "+" : ""}
                        {formatMoney(row.change, row.currency)}
                      </span>
                      <small className="text-color-secondary">
                        {formatCompact(row.start)} → {formatCompact(row.end)}
                      </small>
                    </div>
                  )}
                />
                <Column
                  header="%"
                  className="white-space-nowrap"
                  body={(row) => (
                    <div className="flex flex-column">
                      <span>{percentOrDash(row.changePercent)}</span>
                      {row.annualizedPercent !== null && (
                        <small className="text-color-secondary">
                          {percentOrDash(row.annualizedPercent)} anual
                        </small>
                      )}
                    </div>
                  )}
                />
              </DataTable>
            )}
          </Card>
        </div>

        <div className="col-12">
          <Card
            title="Por oficina"
            subTitle={`Ahora mismo · 1 USD = ${formatNumber(
              wealth.usdRateToCup
            )} CUP (Nomencladores › Monedas)`}
          >
            {wealth.offices.length === 0 ? (
              <NoData message="No hay inventario en esta selección" />
            ) : (
              <DataTable
                value={wealth.offices}
                dataKey={(row) => `${row.business.id}-${row.office?.id ?? 0}`}
                sortField="value.costUsd"
                sortOrder={-1}
                size="small"
                scrollable
              >
                <Column field="business.name" header="Empresa" sortable />
                <Column
                  field="office.name"
                  header="Oficina"
                  sortable
                  body={(row) =>
                    row.office ? (
                      row.office.name
                    ) : (
                      <Tag value="Sin oficina" severity="secondary" />
                    )
                  }
                />
                <Column
                  field="value.costUsd"
                  header="Al costo"
                  sortable
                  align="right"
                  body={(row) => formatMoney(row.value.costUsd, USD)}
                />
                <Column
                  header="Peso"
                  align="right"
                  body={(row) =>
                    total.costUsd > 0
                      ? `${formatNumber(
                          Math.round((row.value.costUsd / total.costUsd) * 100)
                        )} %`
                      : "—"
                  }
                />
                <Column
                  field="value.saleUsd"
                  header="A precio de venta"
                  sortable
                  align="right"
                  body={(row) => formatMoney(row.value.saleUsd, USD)}
                />
                <Column
                  field="value.marginUsd"
                  header="Margen"
                  sortable
                  align="right"
                  body={(row) => {
                    const rowMarkup = markup(row.value);
                    return (
                      <div className="flex flex-column align-items-end">
                        <span>{formatMoney(row.value.marginUsd, USD)}</span>
                        {rowMarkup !== null && (
                          <small className="text-color-secondary">
                            {formatChange(rowMarkup)} sobre el costo
                          </small>
                        )}
                      </div>
                    );
                  }}
                />
                <Column
                  field="value.units"
                  header="Unidades"
                  sortable
                  align="right"
                  body={(row) => formatNumber(row.value.units)}
                />
                <Column
                  field="value.products"
                  header="Productos"
                  sortable
                  align="right"
                  body={(row) =>
                    row.value.unpricedProducts > 0
                      ? `${formatNumber(row.value.products)} (${formatNumber(
                          row.value.unpricedProducts
                        )} sin valorar)`
                      : formatNumber(row.value.products)
                  }
                />
              </DataTable>
            )}
          </Card>
        </div>
      </div>

      {rebuildDialog}
    </>
  );
}

/**
 * Reconstruye las fotos de días pasados que faltan. Son estimaciones: las
 * existencias de cada día con los precios y tasas de hoy.
 */
function RebuildDialog({ onHide, onDone }) {
  const yesterday = subDays(new Date(), 1);
  const [range, setRange] = useState([subDays(yesterday, 29), yesterday]);
  const [generate, { loading, error }] = useMutation(GENERATE_WEALTH_SNAPSHOTS);
  const ready = range?.[0] && range?.[1];

  const submit = async () => {
    try {
      const { data } = await generate({
        variables: {
          dateFrom: toCalendarDay(range[0]),
          dateTo: toCalendarDay(range[1]),
        },
      });
      onDone(data.generateWealthSnapshots);
    } catch {
      // El mensaje sale de `error`
    }
  };

  return (
    <Dialog
      header="Reconstruir días pasados"
      visible
      onHide={onHide}
      className="w-full md:w-30rem"
      closable={!loading}
      modal
      footer={
        <>
          <Button
            label="Cancelar"
            text
            severity="secondary"
            onClick={onHide}
            disabled={loading}
          />
          <Button
            label="Reconstruir"
            icon="pi pi-history"
            onClick={submit}
            loading={loading}
            disabled={!ready}
          />
        </>
      }
    >
      {error && (
        <Message
          severity="error"
          text={getErrorMessage(error)}
          className="w-full mb-3"
        />
      )}
      <p className="mt-0">
        Crea la foto de los días que no la tienen. Las existencias son las de
        cada día, calculadas con los movimientos de inventario, pero los
        precios y las tasas de cambio son los de hoy: el resultado es una
        estimación y se verá con línea discontinua.
      </p>
      <p>Los días que ya tienen foto no cambian. Como máximo, 366 días.</p>
      <Calendar
        value={range}
        onChange={(e) => setRange(e.value)}
        selectionMode="range"
        dateFormat="dd/mm/yy"
        placeholder="Desde - hasta"
        maxDate={yesterday}
        readOnlyInput
        showIcon
        className="w-full"
      />
    </Dialog>
  );
}
