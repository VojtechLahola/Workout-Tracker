import { useApp } from '../../data/app'
import { plural } from '../../lib/format'
import { bodyTable, setsTable, toCsv, type Table } from './csv'

/** Excel splits cells by the habits of a country. The language of the browser is the best hint there is. */
const decimalComma = () => new Intl.NumberFormat(navigator.language).format(0.5).includes(',')

function download(table: Table, name: string) {
  const url = URL.createObjectURL(new Blob([toCsv(table, decimalComma())], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Some browsers start reading a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function DownloadCard() {
  const { logs, catalog, measurements, today } = useApp()
  const sets = setsTable(logs, catalog)
  const body = bodyTable(measurements)
  // The first row has the titles.
  const count = sets.length - 1
  const days = body.length - 1
  return (
    <div className="card stack">
      <div>
        <h3>Download your data</h3>
        <p className="muted">
          {count + days === 0 ? 'After your first finished set or body measurement, you can download it here.'
            : 'Files for Excel, Google Sheets or Numbers.'}
        </p>
      </div>
      {count > 0 && <button className="secondary" onClick={() => download(sets, `nextload-sets-${today}.csv`)}>Download {plural(count, 'finished set')}</button>}
      {days > 0 && <button className="secondary" onClick={() => download(body, `nextload-body-${today}.csv`)}>Download {plural(days, 'body measurement')}</button>}
    </div>
  )
}
