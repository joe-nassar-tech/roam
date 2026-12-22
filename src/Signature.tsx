import { useState } from 'react'
import { ArrowUpRight, Github, Globe, Instagram, PanelRightOpen, X } from 'lucide-react'

const profiles = [
  { icon: Instagram, label: 'Instagram', handle: 'joe.nassar.404', url: 'https://www.instagram.com/joe.nassar.404/' },
  { icon: Github, label: 'GitHub', handle: 'joe-nassar-tech', url: 'https://github.com/joe-nassar-tech' },
  { icon: Globe, label: 'Website', handle: 'joenassar.info', url: 'https://joenassar.info' },
]

export function Signature() {
  const [open, setOpen] = useState(true)
  return <aside className="signature" aria-label="Created by Joe Nassar">
    <button className="signature-toggle" aria-expanded={open} aria-controls="creator"
      aria-label={open ? 'Close creator panel' : 'Open creator panel'} onClick={() => setOpen(!open)}>
      {open ? <X /> : <PanelRightOpen />}
    </button>
    <div id="creator" hidden={!open}>
      <span className="credit">Designed &amp; coded by</span>
      <strong>Joe Nassar<span>.</span></strong>
      <nav aria-label="Contact Joe Nassar">
        {profiles.map(({icon: Icon, label, handle, url}) =>
          <a key={label} href={url} target="_blank" rel="noopener noreferrer"
            aria-label={label + ' · ' + handle} title={handle}>
            <Icon size={19} /><span>{handle}</span><ArrowUpRight size={15} />
          </a>)}
      </nav>
    </div>
  </aside>
}
