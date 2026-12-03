import { Suspense } from 'react'

export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
	return (
		<div className='min-h-screen flex flex-col justify-center items-center'>
			{/* Clerk's forms read the pathname (request data): stream them in */}
			<Suspense fallback={null}>{children}</Suspense>
		</div>
	)
}
