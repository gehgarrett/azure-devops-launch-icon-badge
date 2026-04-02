import fg = require('fast-glob');
import fs = require('node:fs');
import path = require('node:path');

const PImage: any = require('pureimage');

class IconOptions {
    color: string;
    textColor: string;
    text: string;

    constructor(color: string,
        textColor: string,
        text: string) {
        this.color = color;
        this.textColor = textColor;
        this.text = text;
    }
}

enum BannerVersionNamePosition {
    BottomRight,
    BottomLeft,
    TopLeft,
    TopRight,
}

async function run() {
    try {
        let contents = getRequiredInput('INPUT_Contents')
            .split(/\r?\n/)
            .map((pattern) => pattern.trim())
            .filter((pattern) => pattern.length > 0);

        let sourceFolder = path.resolve(getRequiredInput('INPUT_SourceFolder'));
        let matchedFiles = await fg(contents, {
            cwd: sourceFolder,
            absolute: true,
            onlyFiles: true,
        });

        let bannerVersionNamePosition = getRequiredInput('INPUT_BannerVersionNamePosition');
        let bannerVersionNumberPosition = getInput('INPUT_BannerVersionNumberPosition', 'none');

        let bannerVersionNameColor = getInput('INPUT_BannerVersionNameColor', '#C5000D');
        let bannerVersionNameTextColor = getInput('INPUT_BannerVersionNameTextColor', '#FFFFFF');
        let bannerVersionNameText = getInput('INPUT_BannerVersionNameText', '');

        let bannerVersionNumberColor = getInput('INPUT_BannerVersionNumberColor', '#34424F');
        let bannerVersionNumberTextColor = getInput('INPUT_BannerVersionNumberTextColor', '#FFFFFF');
        let bannerVersionNumberText = getInput('INPUT_BannerVersionNumberText', '');

        let iconHeaderOptions = new IconOptions(bannerVersionNumberColor, bannerVersionNumberTextColor, bannerVersionNumberText);
        let iconHeadbannerOptions = new IconOptions(bannerVersionNameColor, bannerVersionNameTextColor, bannerVersionNameText);

        let font = PImage.registerFont(path.join(__dirname, 'font/Roboto-Bold.ttf'), { family: 'Roboto Bold' });

        await new Promise<void>((resolve, reject) => {
            try {
                font.load(() => resolve());
            } catch (err) {
                reject(err);
            }
        });

        for (let index = 0; index < matchedFiles.length; index++) {
            await generate(matchedFiles[index], bannerVersionNamePosition, bannerVersionNumberPosition, iconHeaderOptions, iconHeadbannerOptions);
        }

        console.log('Banners generation succeeded');
    }
    catch (err) {
        console.error(err);
        process.exitCode = 1;
    }
}

function getRequiredInput(name: string): string {
    let value = process.env[name]?.trim();

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

function getInput(name: string, defaultValue: string): string {
    return process.env[name]?.trim() || defaultValue;
}

async function generate(imagePath: string, headerBannerPosition: string, headerPosition: string, iconHeaderOptions: IconOptions,
    iconHeadbannerOptions: IconOptions) {
    let img: any = await PImage.decodePNGFromStream(fs.createReadStream(imagePath));
    let ctx = img.getContext('2d');
    let x = img.height;
    let y = img.width;

    switch (headerBannerPosition) {
        case 'bottomRight':
            drawHeadbannerRight(ctx, x, y, iconHeadbannerOptions.color, false);
            drawText(ctx, x, y, iconHeadbannerOptions.text, iconHeadbannerOptions.textColor, BannerVersionNamePosition.BottomRight);
            break;
        case 'bottomLeft':
            drawHeadbannerLeft(ctx, x, y, iconHeadbannerOptions.color, false);
            drawText(ctx, x, y, iconHeadbannerOptions.text, iconHeadbannerOptions.textColor, BannerVersionNamePosition.BottomLeft);
            break;
        case 'topLeft':
            drawHeadbannerLeft(ctx, x, y, iconHeadbannerOptions.color, true);
            drawText(ctx, x, y, iconHeadbannerOptions.text, iconHeadbannerOptions.textColor, BannerVersionNamePosition.TopLeft);
            break;
        case 'topRight':
            drawHeadbannerRight(ctx, x, y, iconHeadbannerOptions.color, true);
            drawText(ctx, x, y, iconHeadbannerOptions.text, iconHeadbannerOptions.textColor, BannerVersionNamePosition.TopRight);
            break;
        default:
            break;
    }

    if (headerPosition != 'none') {
        drawVersionheader(ctx, x, y, headerPosition, iconHeaderOptions);
    }

    await PImage.encodePNGToStream(img, fs.createWriteStream(imagePath));
    console.log('Edition succeeded for:' + imagePath);
}

/// Draw version number banner on top or bottom of the icon.
function drawVersionheader(ctx: CanvasRenderingContext2D, x: number, y: number, headerPosition: string, iconHeaderOptions: IconOptions) {
    ctx.save();

    let height = 0.15 * y;
    let width = 0.5 * x;

    ctx.fillStyle = iconHeaderOptions.color;

    if (headerPosition == 'top') {
        ctx.fillRect(0.25 * x, 0, width, height);
    } else if (headerPosition == 'bottom') {
        ctx.fillRect(0.25 * x, y - height, width, height);
    } else if (headerPosition == 'center') {
        ctx.fillRect(0.25 * x, ((y + height)  / 2) - height, width, height);
    }


    ctx.fillStyle = iconHeaderOptions.textColor;

    computeFontSize(ctx, iconHeaderOptions.text, width, height);

    let measure = ctx.measureText(iconHeaderOptions.text);
    let textCenterX = (x / 2) - (measure.width / 2);
    var textCenterY = 0;

    if (headerPosition == 'top') {
        textCenterY = height - (((height) - measure.emHeightAscent - measure.emHeightDescent) / 2);
    } else if (headerPosition == 'bottom') {
        textCenterY = y - (((height) - measure.emHeightAscent - measure.emHeightDescent) / 2);
    } else if (headerPosition == 'center') {
        textCenterY = ((y + height) / 2) - (((height) - measure.emHeightAscent - measure.emHeightDescent) / 2);
    }

    ctx.translate(textCenterX, textCenterY);
    ctx.fillText(iconHeaderOptions.text, 0, 0);

    ctx.restore();
}

/// Draw version name banner on top or bottom right corner of the icon.
function drawHeadbannerRight(ctx: CanvasRenderingContext2D, x: number, y: number, headbannerColor: string, onTop: boolean) {
    ctx.beginPath();
    ctx.moveTo(0.3 * x, onTop ? 0 : y);
    ctx.lineTo(x, onTop ? 0.7 * y : 0.3 * y);
    ctx.lineTo(x, 0.5 * y);
    ctx.lineTo(x * 0.5, onTop ? 0 : y);
    ctx.closePath();
    ctx.fillStyle = headbannerColor;
    ctx.fill();
}

/// Draw version name banner on top or bottom left corner of the icon.
function drawHeadbannerLeft(ctx: CanvasRenderingContext2D, x: number, y: number, headbannerColor: string, onTop: boolean) {
    ctx.beginPath();
    ctx.moveTo(0.7 * x, onTop ? 0 : y);
    ctx.lineTo(0, onTop ? 0.7 * y : 0.3 * y);
    ctx.lineTo(0, 0.5 * y);
    ctx.lineTo(x * 0.5, onTop ? 0 : y);
    ctx.closePath();
    ctx.fillStyle = headbannerColor;
    ctx.fill();
}

/// Draw version name text on the right corner of the icon.
function drawText(ctx: CanvasRenderingContext2D, x: number, y: number, headbannerText: string, headbannerTextColor: string, headbannerPosition: BannerVersionNamePosition) {
    // Save current matrix state.
    ctx.save();

    // compute trapezoids bases
    let b = Math.sqrt(Math.pow(0.5 * x, 2) + Math.pow(0.5 * y, 2));
    let B = Math.sqrt(Math.pow((0.7) * x, 2) + Math.pow((0.7) * y, 2));

    // compute triangles areas
    let aTrg = 0.7 * x * 0.7 * y / 2;
    let aTrp = 0.5 * x * 0.5 * y / 2;

    // compute headbanner height
    let headbannerHeight = 2 * (aTrg - aTrp) / (B + b);

    ctx.fillStyle = headbannerTextColor;

    computeFontSize(ctx, headbannerText, b, headbannerHeight);

    let textHeight = ctx.measureText(headbannerText.toUpperCase());

    let ratio = 0.3255;

    // Calculate diagonal coordinates
    let teta = Math.acos(headbannerHeight / (0.2 * y)) * 180 / Math.PI;
    let a = Math.sin(teta) * 0.2 * y;
    let x1 = 1 - (((a * headbannerHeight) / (0.2 * y)) / x);

    var centerX = 0;

    if (headbannerPosition == BannerVersionNamePosition.TopRight || headbannerPosition == BannerVersionNamePosition.BottomRight) {
        centerX = ((0.5 + x1) * x) / 2;
    }
    else if (headbannerPosition == BannerVersionNamePosition.BottomLeft || headbannerPosition == BannerVersionNamePosition.TopLeft) {
        centerX = ((0.5 + (1 - x1)) * x) / 2;
    }

    centerX = centerX - (textHeight.width * ratio);

    var y1 = Math.sqrt(Math.pow(headbannerHeight, 2) - Math.pow(((1 - x1) * x), 2)) / y;
    var centerY = 0;

    // compute position and rotation angle
    var angle = Math.atan((0.5 * y) / (0.5 * x)) * 180 / Math.PI;

    if (headbannerPosition == BannerVersionNamePosition.BottomRight || headbannerPosition == BannerVersionNamePosition.BottomLeft) {
        centerY = ((1 + (0.5 - y1)) * y) / 2;
    } else if (headbannerPosition == BannerVersionNamePosition.TopRight || headbannerPosition == BannerVersionNamePosition.TopLeft) {
        centerY = ((0.5 + y1) * y) / 2;
    }

    var letterHeight = (textHeight.emHeightAscent - textHeight.emHeightDescent) / 2;

    switch (headbannerPosition) {
        case BannerVersionNamePosition.BottomRight:
            centerY = centerY + (textHeight.width * ratio);
            ctx.translate(centerX + (letterHeight * ratio), centerY + (letterHeight * ratio));
            ctx.rotate(- angle * Math.PI / 180);
            ctx.fillText(headbannerText.toUpperCase(), 0, 0);
            break;
        case BannerVersionNamePosition.TopLeft:
            centerY = centerY + (textHeight.width * ratio);
            ctx.translate(centerX, centerY + letterHeight);
            ctx.rotate(- angle * Math.PI / 180);
            ctx.fillText(headbannerText.toUpperCase(), 0, 0);
            break;
        case BannerVersionNamePosition.BottomLeft:
            centerY = centerY - (textHeight.width * ratio);
            ctx.translate(centerX - letterHeight, centerY);
            ctx.rotate(angle * Math.PI / 180);
            ctx.fillText(headbannerText.toUpperCase(), 0, 0);
            break;
        case BannerVersionNamePosition.TopRight:
            centerY = centerY - (textHeight.width * ratio);
            ctx.translate(centerX - (letterHeight * ratio), centerY + (letterHeight * ratio));
            ctx.rotate(angle * Math.PI / 180);
            ctx.fillText(headbannerText.toUpperCase(), 0, 0);
            break;
    }

    // Reset rotation and translation
    ctx.restore();
}

/// Compute the size of the font to be able to draw inside the banners.
function computeFontSize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxHeight: number) {
    var fontSize = maxHeight * 0.8;
    ctx.font = fontSize + "pt 'Roboto Bold'";
    var reduce = 0;

    while (ctx.measureText(text.toUpperCase()).width > maxWidth) {
        reduce = reduce + 0.001;
        fontSize = maxHeight * (0.8 - reduce);
        ctx.font = fontSize + "pt 'Roboto Bold'";
    }
}

run();
