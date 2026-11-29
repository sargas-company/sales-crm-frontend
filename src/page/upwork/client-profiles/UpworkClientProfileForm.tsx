import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BusinessCenterOutlined } from '@mui/icons-material'

import { TextField } from '../../../ui'
import CountryAutocomplete from '../../../components/_shared/CountryAutocomplete'
import useTheme from '../../../theme/useTheme'
import {
	Field,
	FormHeader,
	FormLoading,
	FormNotFound,
	SectionHead,
} from '../../../components/_shared/FormShell'
import {
	FieldGrid,
	FootActions,
	FootBar,
	FootLeft,
	DotMini,
	PrimaryGhostButton,
	PrimarySolidButton,
	Section,
	Shell,
	Surface,
} from '../../../components/_shared/formShell.styled'
import {
	useCreateUpworkClientProfileMutation,
	useGetUpworkClientProfileQuery,
	useUpdateUpworkClientProfileMutation,
} from '../../../store/upwork/upworkApi'

interface Props {
	mode: 'create' | 'edit'
}

interface FormState {
	firstName: string
	lastName: string
	country: string
}

const empty: FormState = { firstName: '', lastName: '', country: '' }

const UpworkClientProfileForm = ({ mode }: Props) => {
	const nav = useNavigate()
	const { id } = useParams<{ id: string }>()
	const { theme } = useTheme()
	const isDark = theme.mode.name === 'dark'
	const isEdit = mode === 'edit'

	const {
		data: existing,
		isLoading: loadingExisting,
		isError: notFound,
	} = useGetUpworkClientProfileQuery(id ?? '', { skip: !isEdit || !id })

	const [create, { isLoading: creating }] =
		useCreateUpworkClientProfileMutation()
	const [update, { isLoading: updating }] =
		useUpdateUpworkClientProfileMutation()
	const isLoading = creating || updating

	const [fields, setFields] = useState<FormState>(empty)
	const [errors, setErrors] = useState<{ firstName?: string }>({})

	useEffect(() => {
		if (isEdit && existing) {
			setFields({
				firstName: existing.firstName,
				lastName: existing.lastName ?? '',
				country: existing.country ?? '',
			})
		}
	}, [isEdit, existing])

	const setField = <K extends keyof FormState>(k: K, v: FormState[K]) =>
		setFields((p) => ({ ...p, [k]: v }))

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		const firstName = fields.firstName.trim()
		if (!firstName) {
			setErrors({ firstName: 'First name is required' })
			return
		}
		setErrors({})
		const lastName = fields.lastName.trim()
		const country = fields.country.trim()
		if (isEdit && id) {
			await update({
				id,
				patch: {
					firstName,
					lastName: lastName || null,
					country: country || null,
				},
			}).unwrap()
			nav('/upwork/client-profiles')
		} else {
			await create({
				firstName,
				lastName: lastName || undefined,
				country: country || undefined,
			}).unwrap()
			nav('/upwork/client-profiles')
		}
	}

	if (isEdit && loadingExisting)
		return <FormLoading label='Loading client profile…' />
	if (isEdit && notFound)
		return <FormNotFound label='Client profile not found' />

	return (
		<Shell $dark={isDark}>
			<Surface $dark={isDark}>
				<FormHeader
					backTo='/upwork/client-profiles'
					backLabel='Back to client profiles'
					icon={<BusinessCenterOutlined />}
					title={isEdit ? 'Edit client profile' : 'New client profile'}
					subtitle={
						isEdit
							? 'Update client profile details.'
							: 'Create an Upwork client account entry used when logging daily position checks.'
					}
					badgeLabel={isEdit ? 'Editing' : 'New'}
					badgeTone={isEdit ? 'edit' : 'new'}
				/>

				<form onSubmit={handleSubmit} noValidate>
					<Section $delay={80}>
						<SectionHead
							num='01'
							title='Basics'
							hint='First name is required; last name is optional.'
						/>
						<FieldGrid>
							<Field label='First name' required error={errors.firstName}>
								<TextField
									name='firstName'
									value={fields.firstName}
									onChange={(e) => setField('firstName', e.target.value)}
									error={!!errors.firstName}
									width='100%'
								/>
							</Field>
							<Field label='Last name'>
								<TextField
									name='lastName'
									value={fields.lastName}
									onChange={(e) => setField('lastName', e.target.value)}
									width='100%'
								/>
							</Field>
							<Field
								label='Country'
								span='full'
								hint='Optional — pick a country for the client; shown with a flag on the list.'
							>
								<CountryAutocomplete
									name='country'
									value={fields.country}
									onChange={(v) => setField('country', v)}
									placeholder='Any country'
									ariaLabel='Client country'
								/>
							</Field>
						</FieldGrid>
					</Section>

					<FootBar $dark={isDark}>
						<FootLeft $dark={isDark}>
							<DotMini />
							{isEdit
								? 'Changes save on submit.'
								: 'The client profile appears in the list immediately.'}
						</FootLeft>
						<FootActions>
							<PrimaryGhostButton
								type='button'
								onClick={() => nav('/upwork/client-profiles')}
							>
								Cancel
							</PrimaryGhostButton>
							<PrimarySolidButton type='submit' disabled={isLoading}>
								{isLoading
									? isEdit
										? 'Saving…'
										: 'Creating…'
									: isEdit
										? 'Save changes'
										: 'Create client profile'}
							</PrimarySolidButton>
						</FootActions>
					</FootBar>
				</form>
			</Surface>
		</Shell>
	)
}

export default UpworkClientProfileForm
