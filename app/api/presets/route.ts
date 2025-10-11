import { NextResponse } from 'next/server';
import { getPresets, setPreset, deletePreset } from '@/lib/presets';
import { Presets, Preset } from '@/lib/types';

export async function GET() {
  try {
    const presets = await getPresets();
    return NextResponse.json(presets);
  } catch (error) {
    console.error('Presets API error:', error);
    return NextResponse.json(
      { error: 'Failed to load presets' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, preset } = body;

    if (!preset) {
      return NextResponse.json(
        { error: 'Preset data is required' },
        { status: 400 }
      );
    }

    // Generate preset key from name (lowercase, replace spaces with hyphens)
    const presetKey = name 
      ? name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      : preset.prompt.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 30);

    if (!presetKey) {
      return NextResponse.json(
        { error: 'Invalid preset name' },
        { status: 400 }
      );
    }

    // Set the name if not provided
    const presetWithName = {
      ...preset,
      name: name || preset.prompt.slice(0, 30)
    };

    await setPreset(presetKey, presetWithName);
    
    return NextResponse.json({ 
      success: true, 
      key: presetKey, 
      preset: presetWithName 
    });
    
  } catch (error) {
    console.error('Create preset error:', error);
    return NextResponse.json(
      { error: 'Failed to create preset' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { key, preset } = body;

    if (!key || !preset) {
      return NextResponse.json(
        { error: 'Preset key and data are required' },
        { status: 400 }
      );
    }

    await setPreset(key, preset);
    
    return NextResponse.json({ 
      success: true, 
      key, 
      preset 
    });
    
  } catch (error) {
    console.error('Update preset error:', error);
    return NextResponse.json(
      { error: 'Failed to update preset' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const key = url.searchParams.get('key');

    if (!key) {
      return NextResponse.json(
        { error: 'Preset key is required' },
        { status: 400 }
      );
    }

    const deleted = await deletePreset(key);
    
    if (!deleted) {
      return NextResponse.json(
        { error: 'Preset not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ 
      success: true, 
      key 
    });
    
  } catch (error) {
    console.error('Delete preset error:', error);
    return NextResponse.json(
      { error: 'Failed to delete preset' },
      { status: 500 }
    );
  }
}