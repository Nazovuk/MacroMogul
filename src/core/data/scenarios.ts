import { GameWorld } from '../ecs/world'
import { Finances, PublicTrust } from '../ecs/components'

export interface ScenarioChoice {
  id: string
  labelKey: string // translation key for the button text
  tooltipKey: string // translation key for the hover explainer
  cashCost?: number
  effect: (world: GameWorld) => void
}

export interface ScenarioDef {
  id: string
  titleKey: string
  textKey: string
  triggerCondition: (world: GameWorld) => boolean
  choices: ScenarioChoice[]
  isGlobal?: boolean // If true, applies to the world market, else targeted at player
}

/**
 * Registry of deep branching scenarios.
 */
export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'global-recession',
    titleKey: 'scenarios.recession.title',
    textKey: 'scenarios.recession.text',
    isGlobal: true,
    triggerCondition: (world: GameWorld) => {
        // Trigger around tick 500 (~6 months in) if not triggered before
        return world.tick > 500 && !world.activeScenarios.includes('global-recession')
    },
    choices: [
      {
        id: 'recession-cut-costs',
        labelKey: 'scenarios.recession.choice_cut_costs',
        tooltipKey: 'scenarios.recession.choice_cut_costs_tt',
        effect: (world: GameWorld) => {
           // Global demand drops by 30%, but player gets a small cash injection from 'liquidating assets'
           // This requires modifying the economy loop to read world.gameState.macroMultiplier or similar
           // For now, we manually adjust player finances directly
           if (world.playerEntityId) {
              Finances.cash[world.playerEntityId] += 500000 
           }
        }
      },
      {
         id: 'recession-invest',
         labelKey: 'scenarios.recession.choice_invest',
         tooltipKey: 'scenarios.recession.choice_invest_tt',
         cashCost: 1000000,
         effect: (world: GameWorld) => {
             // Pay 1M cash, but player PR appeal gets a permanent boost because they held strong
             if (world.playerEntityId) {
                Finances.cash[world.playerEntityId] -= 1000000
                PublicTrust.trustScore[world.playerEntityId] += 15 
             }
         }
      }
    ]
  },
  {
      id: 'supplier-strike',
      titleKey: 'scenarios.strike.title',
      textKey: 'scenarios.strike.text',
      isGlobal: false,
      triggerCondition: (world: GameWorld) => {
          // Trigger randomly if player has more than 2M cash (they are a big target)
          return world.tick > 800 && 
                 world.playerEntityId > 0 && 
                 Finances.cash[world.playerEntityId] > 2000000 && 
                 Math.random() < 0.005 &&
                 !world.activeScenarios.includes('supplier-strike')
      },
      choices: [
          {
              id: 'strike-pay-ransom',
              labelKey: 'scenarios.strike.choice_pay',
              tooltipKey: 'scenarios.strike.choice_pay_tt',
              cashCost: 800000,
              effect: (world: GameWorld) => {
                 if (world.playerEntityId) {
                    Finances.cash[world.playerEntityId] -= 800000
                 }
              }
          },
          {
              id: 'strike-ignore',
              labelKey: 'scenarios.strike.choice_ignore',
              tooltipKey: 'scenarios.strike.choice_ignore_tt',
              effect: (world: GameWorld) => {
                 // Wipes out half of player inventory across all their buildings
                 if (world.playerEntityId) {
                     // We would iterate through player buildings and halve inventory.
                     // For simplicity in this demo definition, we deduct PR and some cash.
                     PublicTrust.trustScore[world.playerEntityId] = Math.max(0, PublicTrust.trustScore[world.playerEntityId] - 20)
                 }
              }
          }
      ]
  }
]
