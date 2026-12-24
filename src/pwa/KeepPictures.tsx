import { useEffect } from 'react'
import { useApp } from '../data/app'
import { ownPictures } from './ownPictures'
import { tellWorker } from './worker'

/** Shows nothing. Once the page is quiet, saves the pictures of the user's own workouts for when there is no connection. */
export function KeepPictures() {
  const { workouts, logs, catalog } = useApp()
  const list = ownPictures(workouts, logs, catalog).join('\n')
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
    if (connection?.saveData) return
    const timer = setTimeout(() => {
      void tellWorker('pictures', list ? list.split('\n').map((url) => new URL(url, document.baseURI).href) : [])
    }, 5000)
    return () => clearTimeout(timer)
  }, [list])
  return null
}
