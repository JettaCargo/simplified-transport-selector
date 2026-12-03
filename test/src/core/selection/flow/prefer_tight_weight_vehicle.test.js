const { expect } = require('chai')
const { select_transports } = require('../../../../../build/index')
const {
    vehicle_objective_weight,
} = require('../../../../../build/core/solver/objective/vehicle_objective_weight')

/**
 * ISSUE-2123 / METALSA Abreu: AMOUNT+VOLUME with equal cost and equal volume
 * must prefer the tighter supported_weight when both types fit the pack.
 */
describe('Prefer tighter weight vehicle (ISSUE-2123)', function ()
{
    it('objective ranks Simples below Trucada when criteria omit WEIGHT', function ()
    {
        const ranked_cost = new Map([
            ['simples', 0],
            ['trucada', 0],
        ])
        const request = {
            first_criteria: 'AMOUNT',
            second_criteria: 'VOLUME',
            gaps: { weight: 0, volume: 0 },
        }
        const simples = build_parsed_vehicle('simples', 25500)
        const trucada = build_parsed_vehicle('trucada', 32000)

        const simples_objective = vehicle_objective_weight(simples, request, ranked_cost)
        const trucada_objective = vehicle_objective_weight(trucada, request, ranked_cost)

        expect(simples_objective).to.be.below(trucada_objective)
    })

    it('selects Carreta Simples when both Simples and Trucada fit ~22t packs', async function ()
    {
        const response = await select_transports(build_metalsa_style_payload())
        expect(response.apiError, JSON.stringify(response)).to.equal(undefined)
        expect(response.vehicles_array).to.have.length(2)

        const type_ids = response.vehicles_array.map(entry => entry.vehicle.id)
        expect(type_ids.every(id => id === 'carreta_simples')).to.equal(true)
        expect(type_ids).to.not.include('carreta_trucada')
    })
})

/**
 * @param {string} id vehicle id
 * @param {number} supported_weight payload kg
 * @returns {object}
 */
function build_parsed_vehicle(id, supported_weight)
{
    const length = 12
    const width = 2.44
    const height = 2.4
    return {
        id,
        name: id,
        amount: 1,
        unlimited: true,
        cost: 1,
        supported_weight,
        stock: null,
        volume: length * width * height,
        containers: [{
            id: `${id}_box`,
            name: id,
            sequencia: 1,
            length,
            width,
            height,
            supported_weight,
        }],
    }
}

/**
 * Two ~22t pedidos; Simples 25.5t and Trucada 32t both fit; equal cost/volume.
 * Trucada listed first to match production preference bias when objective ties.
 * @returns {object}
 */
function build_metalsa_style_payload()
{
    const box = {
        length: 12,
        width: 2.44,
        height: 2.4,
    }
    return {
        gapVolume: 0,
        gapWeight: 0,
        first_criteria: 'AMOUNT',
        second_criteria: 'VOLUME',
        config: {
            enable_minimum_required_vehicles: false,
            measures_for_transport_choice_heuristics: [
                'SUPPORTED_WEIGHT',
                'WEIGHT',
                'HEIGHT',
                'LENGTH',
                'WIDTH',
            ],
            minimum_required_volume: 0,
            minimum_required_supported_weight: 0,
        },
        accessories: [],
        vehicles: [
            {
                id: 'carreta_trucada',
                name: 'Carreta Trucada',
                amount: 1,
                unlimited: true,
                // Slightly cheaper: without WEIGHT tie-break the LP prefers Trucada.
                cost: 0,
                supported_weight: 32000,
                containers: [{
                    id: 'trucada_box',
                    name: 'Carreta Trucada',
                    sequencia: 1,
                    supported_weight: 32000,
                    ...box,
                }],
            },
            {
                id: 'carreta_simples',
                name: 'Carreta Simples',
                amount: 1,
                unlimited: true,
                cost: 1,
                supported_weight: 25500,
                containers: [{
                    id: 'simples_box',
                    name: 'Carreta Simples',
                    sequencia: 1,
                    supported_weight: 25500,
                    ...box,
                }],
            },
        ],
        collects: [
            build_collect('pedido_a', 22000),
            build_collect('pedido_b', 23000),
        ],
    }
}

/**
 * @param {string} id collect id
 * @param {number} weight kg
 * @returns {object}
 */
function build_collect(id, weight)
{
    return {
        id,
        restrictedToVehicles: [],
        items: [{
            id: `${id}_item`,
            name: id,
            amount: 1,
            weight,
            length: 2,
            width: 2,
            height: 1.5,
            volume: 6,
            supported_weight: 0,
            priority: false,
            unlimited: false,
            type: 'Caixa',
            current_rotation: 'POS1',
            rotations: ['POS1'],
        }],
    }
}
