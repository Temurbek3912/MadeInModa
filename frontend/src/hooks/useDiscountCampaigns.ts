'use client'
import { useState } from 'react'
import { useAsync } from './shared/useAsync'
import { DiscountCampaignService } from '@/core/services'
import type { DiscountCreateInput, DiscountUpdateInput } from '@/core/repositories/interfaces'

export function useDiscountCampaigns() {
  const { data, isLoading, error, refetch } = useAsync(() => DiscountCampaignService.list(), [])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  async function create(input: DiscountCreateInput): Promise<boolean> {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await DiscountCampaignService.create(input)
      refetch()
      return true
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Не удалось создать акцию')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  async function update(id: string, input: DiscountUpdateInput): Promise<boolean> {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await DiscountCampaignService.update(id, input)
      refetch()
      return true
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Не удалось изменить акцию')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  async function remove(id: string): Promise<void> {
    await DiscountCampaignService.remove(id)
    refetch()
  }

  return { discounts: data, isLoading, error, isSubmitting, submitError, create, update, remove }
}
