// src/app/api/stripe/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { supabaseAdmin } from '@/lib/supabase'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!

const PLAN_CREDITS: Record<string, number> = {
  pro: 84_000,
  premium: 500_000,
}

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err: any) {
    console.error('Webhook signature failed:', err.message)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.CheckoutSession
      const userId = session.metadata?.userId
      const planName = session.metadata?.planName

      if (!userId || !planName) break

      // Update subscription record
      await supabaseAdmin.from('stripe_subscriptions').upsert({
        user_id: userId,
        stripe_customer_id: session.customer as string,
        stripe_subscription_id: session.subscription as string,
        plan_name: planName,
        status: 'active',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' })

      // Update user plan
      await supabaseAdmin.from('user_profiles').update({ plan_name: planName }).eq('id', userId)

      // Reset credits to new plan
      const newCredits = PLAN_CREDITS[planName] ?? 100
      await supabaseAdmin.from('credits').update({
        plan_name: planName,
        total_credits: newCredits,
        used_credits: 0,
        reset_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      }).eq('user_id', userId)

      break
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription
      const { data: record } = await supabaseAdmin
        .from('stripe_subscriptions')
        .select('user_id')
        .eq('stripe_subscription_id', sub.id)
        .single()

      if (record) {
        await supabaseAdmin.from('stripe_subscriptions').update({ status: 'canceled' }).eq('stripe_subscription_id', sub.id)
        await supabaseAdmin.from('user_profiles').update({ plan_name: 'free' }).eq('id', record.user_id)
        await supabaseAdmin.from('credits').update({
          plan_name: 'free',
          total_credits: 100,
          used_credits: 0,
        }).eq('user_id', record.user_id)
      }
      break
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice
      console.error('Payment failed for customer:', invoice.customer)
      break
    }
  }

  return NextResponse.json({ received: true })
}
