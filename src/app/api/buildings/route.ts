import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cachedJson, errorJson } from '@/lib/api-cache';

export async function GET(request: NextRequest) {
    try {
        const buildings = await prisma.building.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                _count: {
                    select: { properties: true }
                }
            }
        });
        return cachedJson({ data: buildings }, { cdn: 30, swr: 120 });
    } catch (error) {
        console.error('Error fetching buildings:', error);
        return errorJson('Failed to fetch buildings');
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        if (!body.name) {
            return NextResponse.json(
                { error: 'Building name is required' },
                { status: 400 }
            );
        }

        // Parse units to create
        const totalUnits = body.totalUnits ? parseInt(body.totalUnits) : 0;
        let unitsToCreate: string[] = [];
        
        if (body.apartmentNumbers && body.apartmentNumbers.trim() !== '') {
            unitsToCreate = body.apartmentNumbers.split(',').map((s: string) => s.trim()).filter(Boolean);
        } else if (totalUnits > 0) {
            unitsToCreate = Array.from({ length: totalUnits }, (_, i) => String(i + 1));
        }

        const building = await prisma.$transaction(async (tx) => {
            const newBuilding = await tx.building.create({
                data: {
                    name: body.name,
                    location: body.location || null,
                    buildingNumber: body.buildingNumber || null,
                    laneNumber: body.laneNumber || null,
                    block: body.block || null,
                    complexNumber: body.complexNumber || null,
                    streetNumber: body.streetNumber || null,
                    usage: body.usage || null,
                    floors: body.floors ? parseInt(body.floors) : null,
                    totalUnits: unitsToCreate.length,
                }
            });

            if (unitsToCreate.length > 0) {
                await tx.property.createMany({
                    data: unitsToCreate.map(unitNum => ({
                        buildingId: newBuilding.id,
                        title: `${newBuilding.name} - Unit ${unitNum}`,
                        unitNumber: unitNum,
                        type: 'apartment', // default type for generated units
                        listingType: 'rent',
                        status: 'available',
                        price: 0,
                    }))
                });
            }

            return newBuilding;
        });

        return NextResponse.json({ data: building }, { status: 201 });
    } catch (error) {
        console.error('Error creating building:', error);
        return NextResponse.json({ error: 'Failed to create building' }, { status: 500 });
    }
}
