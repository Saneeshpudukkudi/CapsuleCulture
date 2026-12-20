import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './index.css';
const CapsuleAssembly = lazy(() => import('./components/CapsuleAssembly'));

const wa = (message = 'Hi Capsule Culture, I would like to discuss a capsule project.') => `https://wa.me/918848337921?text=${encodeURIComponent(message)}`;
const profiles = [
  {
    name: 'Instagram',
    url: 'https://www.instagram.com/cc_capsule_culture/',
    icon: <g fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.5" cy="6.6" r="1.15" fill="currentColor" stroke="none" />
    </g>,
  },
  {
    name: 'Facebook',
    url: 'https://www.facebook.com/profile.php?id=61583151132210',
    icon: <path d="M22 12a10 10 0 1 0-11.7 9.85v-7.1H7.8V12h2.5V9.8c0-2.65 1.55-4.12 3.97-4.12 1.14 0 2.34.2 2.34.2v2.58h-1.33c-1.3 0-1.68.8-1.68 1.62V12h2.88l-.46 2.75H13.6v7.12A10 10 0 0 0 22 12Z" />,
  },
  {
    name: 'YouTube',
    url: 'https://www.youtube.com/@capsuleculture-official',
    icon: <path fillRule="evenodd" d="M12 4.5c-2.8 0-6.2.1-8 .5a3.4 3.4 0 0 0-2.5 2.5C1.1 9 1 10.5 1 12s.1 3 .5 4.5A3.4 3.4 0 0 0 4 19c1.8.4 5.2.5 8 .5s6.2-.1 8-.5a3.4 3.4 0 0 0 2.5-2.5c.4-1.5.5-3 .5-4.5s-.1-3-.5-4.5A3.4 3.4 0 0 0 20 5c-1.8-.4-5.2-.5-8-.5ZM10 8.7v6.6l5.7-3.3Z" />,
  },
];

function SocialLinks() {
  return (
    <nav className="social-links" aria-label="Capsule Culture on social media">
      {profiles.map(({ name, url, icon }) => (
        <a key={name} href={url} target="_blank" rel="noopener noreferrer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {icon}
          </svg>
          {name}
        </a>
      ))}
    </nav>
  );
}

const models = [
  ['Premium living', 'A custom space for holiday stays, guest accommodation or everyday living.', '/gallery-exterior2.jpg'],
  ['Resort stays', 'Distinctive guest accommodation tailored to its setting.', '/1%20(18).jpg'],
  ['Modular offices', 'Purpose-built workspaces with the layout and facilities your team needs.', '/1%20(13).jpg'],
  ['Fitness capsules', 'A compact training space planned for equipment, mirrors and natural light.', '/1%20(19).jpg'],
];
const questions = [
  ['Can I customize the layout?', 'Yes. Size, layout, finishes and features are discussed for each project.'],
  ['Do you build on site?', 'On-site and off-site construction options depend on your project and site access.'],
  ['How much will it cost?', 'Pricing depends on size, specifications, location and site conditions. Contact us for a tailored quotation.'],
  ['What is included in the warranty?', 'Coverage depends on the agreed specification and contract. The applicable terms will be set out in your quotation.'],
];
const buildStages = [
  ['01', 'A strong start.', 'This 14 ft × 10 ft capsule rests on raised steel supports. We plan the foundation around your site.'],
  ['02', 'The capsule takes shape.', 'A welded steel frame defines the floor, roof and rounded corners.'],
  ['03', 'Comfort inside.', 'A tiled floor with a warm wood finish runs from the entrance to the back wall. Insulation lines the shell.'],
  ['04', 'Light comes in.', 'Five glass panels span the front. The centre panel opens out to keep the floor space clear inside.'],
  ['05', 'Made for living.', 'The bed and armchair sit on the left. A wardrobe and mini fridge fit beside the bathroom, with the washbasin near the entrance.'],
  ['06', 'Weather ready.', 'The white shell curves around the roof and sides. A recessed timber surround frames the glass entrance.'],
  ['07', 'Ready to make yours.', 'The curtains part and the door opens onto a full-width deck. Explore this 140 sq ft layout or plan your own.'],
];

function BuildStory() {
  const section = useRef(null);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    // On a fresh visit the browser can look for the anchor before React mounts.
    const hash = window.location.hash;
    if (window.scrollY === 0 && (hash === '#build' || hash === '#capsule-140')) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference(); preference.addEventListener('change', updatePreference);
    let ticking = false;
    const update = () => {
      const el = section.current;
      if (el) {
        // Use the cards themselves. On mobile the sticky preview occupies a
        // separate row, so the text is read in the space below the preview.
        const first = el.querySelector('.build-step').getBoundingClientRect();
        const last = el.querySelector('.build-step:last-child').getBoundingClientRect();
        const preview = el.querySelector('.build-sticky');
        const stacked = window.matchMedia('(max-width: 850px)').matches;
        const top = parseFloat(getComputedStyle(preview).top) + (stacked ? preview.offsetHeight : 0);
        const readingLine = (window.innerHeight + top) / 2;
        const start = first.top + first.height / 2;
        // The last card has extra space to explore the finished capsule.
        // Keep that space out of the animation timeline.
        const end = last.top + first.height / 2;
        const steps = buildStages.length - 1;
        const position = steps * (readingLine - start) / Math.max(1, end - start);
        const finish = steps - 1;
        const stage = position <= finish ? position : finish + (position - finish) / .68;
        setProgress(Math.max(0, Math.min(1, stage / steps)));
      }
      ticking = false;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    update(); window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    return () => { preference.removeEventListener('change', updatePreference); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  const current = Math.round(progress * (buildStages.length - 1));
  return <section className="build-story" id="build" aria-label="How a capsule takes shape">
    <div className="build-head wrap"><span className="eyebrow">THE MAKING OF A SPACE</span><h2>Watch an idea<br/><em>come together.</em></h2><p>Scroll to build a capsule, one layer at a time.</p></div>
    <div className="build-layout" ref={section}>
      <div className="build-copy">{buildStages.map(([number,title,desc],i) => (
        <article id={i === 6 ? 'capsule-140' : undefined} className={`build-step ${current===i?'active':''}`} key={number}>
          <div>
            <span className="build-number">{number} <span>/ 07</span></span>
            <h3>{title}</h3>
            <p>{desc}</p>
            {i === 6 && <a className="button dark" href="#contact">Start your project ↗</a>}
          </div>
        </article>
      ))}</div>
      <div className="build-sticky"><div className="build-viewport"><Suspense fallback={<div className="assembly-loading">Preparing the capsule…</div>}><CapsuleAssembly progress={progress} reducedMotion={reducedMotion}/></Suspense><div className="build-display"><span>CAPSULE CULTURE <span>·</span> THE BUILD</span><strong>{String(current+1).padStart(2,'0')} <i>/ 07</i></strong></div><div className="build-progress"><span style={{width:`${Math.max(4,progress*100)}%`}}/></div><div className="build-caption">Architectural illustration · Specifications vary by project</div></div></div>
    </div>
  </section>;
}

export default function App() {
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', location: '', type: 'Living capsule', message: '' });
  const [status, setStatus] = useState('idle');
  async function submit(e) {
    e.preventDefault(); setStatus('sending');
    try {
      const r = await fetch('https://formspree.io/f/xqerkpvw', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(form) });
      if (!r.ok) throw new Error('Failed');
      setStatus('success'); setForm({ name: '', phone: '', location: '', type: 'Living capsule', message: '' });
    } catch { setStatus('error'); }
  }
  return <>
    <header className="header"><div className="wrap nav"><a className="brand" href="#top"><span className="mark">CC</span><span>CAPSULE<br/>CULTURE</span></a><button className="menu" aria-label="Toggle menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close ×' : 'Menu ☰'}</button><nav className={menu ? 'open' : ''} aria-label="Main navigation">{[['Models','#models'],['How it works','#process'],['About','#about'],['Visit','#visit'],['Contact','#contact']].map(([label,url]) => <a key={url} href={url} onClick={() => setMenu(false)}>{label}</a>)}<a className="nav-cta" href={wa()} target="_blank" rel="noopener noreferrer">WhatsApp us ↗</a></nav></div></header>
    <main id="top">
      <section className="hero"><img width="1491" height="1055" src="/gallery-exterior1.jpg" alt="Architectural concept of a compact capsule home among trees" fetchPriority="high"/><div className="shade"/><div className="wrap hero-inner"><span className="eyebrow">PREFAB SPACES · KANNUR, KERALA</span><h1>Small footprint.<br/><em>Big possibilities.</em></h1><p>Custom-built capsule spaces for living, hospitality and work. Designed around your needs, made for your site.</p><div className="actions"><a className="button light" href="#build">See how it comes together ↗</a><a className="underlink" href="#contact">Plan your project ↗</a></div><small className="visual-label">Concept visualisation</small></div></section>
      <aside className="project-links" id="projects" aria-label="Project updates">
        <div className="wrap">
          <span className="eyebrow">FOLLOW OUR PROJECTS</span>
          <SocialLinks />
        </div>
      </aside>
      <BuildStory/>
      <section className="section intro" id="about"><div className="wrap two-col"><div><span className="eyebrow">WHAT WE DO</span><h2>Built for the way<br/>you want to use it.</h2></div><div><p>Capsule Culture creates custom modular spaces for homes, resorts and businesses. We plan the design around your site and intended use, then discuss the materials, finish and installation for your project.</p><a className="inline" href="#process">See how we work ↗</a></div></div></section>
      <section className="section models" id="models"><div className="wrap"><div className="section-title"><div><span className="eyebrow">EXPLORE THE POSSIBILITIES</span><h2>Spaces with a purpose.</h2></div><p>Every project can be planned around your requirements.</p></div><div className="cards">{models.map(([name,detail,img],i) => <article className="card" key={name}><div className="card-image"><img src={img} alt={`${name} architectural design concept`} loading="lazy"/><span>Design concept</span></div><div className="card-body"><small>0{i+1} / 04</small><h3>{name}</h3><p>{detail}</p><a href={wa(`Hi Capsule Culture, I would like to know more about ${name.toLowerCase()}.`)} target="_blank" rel="noopener noreferrer">Enquire about this space ↗</a></div></article>)}</div></div></section>
      <section className="band visit" id="visit" aria-labelledby="visit-heading">
        <div className="wrap two-col">
          <div>
            <span className="eyebrow">EXPERIENCE CENTRE · KANNUR</span>
            <h2 id="visit-heading">Step inside our<br />140 sq ft capsule.</h2>
          </div>
          <div>
            <p>See how a bed, a kitchen and a bathroom fit into a 14 ft × 10 ft space. Visits are by appointment only.</p>
            <a className="button light" href={wa('Hi Capsule Culture, I’d like to visit the 140 sq ft capsule in Kannur. Could you share the available dates and directions?')} target="_blank" rel="noopener noreferrer">
              Request a visit on WhatsApp ↗
            </a>
            <a className="visit-article" href="https://www.vanitha.in/veedu/dream-home/2026/07/03/small-house-for-small-family.html" target="_blank" rel="noopener noreferrer">
              Read the <em>Vanitha</em> feature in Malayalam ↗
            </a>
          </div>
        </div>
      </section>
      <section className="section process" id="process"><div className="wrap"><span className="eyebrow">A STRAIGHTFORWARD PROCESS</span><h2>From idea to handover.</h2><div className="steps">{[['01','Tell us your idea','Share the intended use, approximate size, location and budget.'],['02','Plan the details','We discuss the layout, finishes, site needs and a tailored quotation.'],['03','Build and hand over','Your capsule is fabricated and installed according to the agreed scope.']].map(([n,t,d]) => <div className="step" key={n}><strong>{n}</strong><h3>{t}</h3><p>{d}</p></div>)}</div></div></section>
      <section className="section faq"><div className="wrap two-col"><div><span className="eyebrow">GOOD TO KNOW</span><h2>Questions, answered.</h2></div><div>{questions.map(([q,a]) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></div></section>
      <section className="section contact" id="contact"><div className="wrap two-col"><div><span className="eyebrow">LET’S TALK</span><h2>Have a space<br/>in mind?</h2><p>Tell us where your project is and what you’re planning. We’ll help you explore the next steps.</p><a className="button light" href={wa()} target="_blank" rel="noopener noreferrer">Start on WhatsApp ↗</a><div className="details"><a href="tel:+918848337921">+91 88483 37921</a><a href="mailto:capsuleculture.kerala@gmail.com">capsuleculture.kerala@gmail.com</a><span>Therur Palayode, Kannur, Kerala</span></div></div><form onSubmit={submit}><h3>Send an enquiry</h3><label>Name<input required name="name" autoComplete="name" value={form.name} onChange={e => setForm({...form,name:e.target.value})}/></label><label>Phone / WhatsApp<input required type="tel" name="phone" autoComplete="tel" value={form.phone} onChange={e => setForm({...form,phone:e.target.value})}/></label><div className="form-row"><label>Project location<input required name="location" value={form.location} onChange={e => setForm({...form,location:e.target.value})}/></label><label>Type of space<select name="type" value={form.type} onChange={e => setForm({...form,type:e.target.value})}><option>Living capsule</option><option>Resort unit</option><option>Office / commercial</option><option>Other</option></select></label></div><label>What are you planning?<textarea name="message" rows="4" placeholder="Approximate size, features, timeline…" value={form.message} onChange={e => setForm({...form,message:e.target.value})}/></label><button className="button dark" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send enquiry ↗'}</button>{status === 'success' && <p role="status">Thank you. Your enquiry has been sent.</p>}{status === 'error' && <p role="alert">We couldn’t send this enquiry. Please use WhatsApp or email us directly.</p>}</form></div></section>
    </main>
    <footer>
      <div className="wrap footer">
        <a className="brand" href="#top"><span className="mark">CC</span><span>CAPSULE<br/>CULTURE</span></a>
        <p>Custom prefabricated spaces, made in Kerala.</p>
        <SocialLinks />
        <small>© {new Date().getFullYear()} Capsule Culture</small>
      </div>
    </footer>
  </>;
}
