import { Suspense } from 'react'
import { NavBar } from './_components/NavBar'

export default function HomeLayout({ children }: LayoutProps<'/[locale]'>) {
	return (
		<div className='selection:bg-[hsl(320,65%,52%,20%)]'>
			{/* The session is request data: the header streams in, keeping its height */}
			<Suspense
				fallback={
					<header className='sticky top-0 z-30 h-16 border-b bg-background/85' />
				}
			>
				<NavBar />
			</Suspense>
			{children}
		</div>
	)
}
