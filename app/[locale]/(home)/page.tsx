import { ClosingCta } from './_components/ClosingCta'
import { Faq } from './_components/Faq'
import { Features } from './_components/Features'
import { Footer } from './_components/Footer'
import { Hero } from './_components/Hero'
import { HowItWorks } from './_components/HowItWorks'
import { Spotlight } from './_components/Spotlight'
import { TodosAndInventory } from './_components/TodosAndInventory'

export default function HomePage() {
	return (
		<>
			<main>
				<Hero />
				<Features />
				<HowItWorks />
				<Spotlight />
				<TodosAndInventory />
				<Faq />
				<ClosingCta />
			</main>
			<Footer />
		</>
	)
}
