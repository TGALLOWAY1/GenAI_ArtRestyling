- Update the project spec document. Give to chatGPT 
    - Gallery
    - Creating variations 
    - Creating blended images 
    

Gallery functionality 
- Zoom on images selected 
- Group images by 'series tag' 
- Delete images with delete key


- Need to review and solidify the image storage system. The directory seems like it's got a lot of strange behavior. 
- Give user a way to delete the original images (edit gallery functionality)


- Do a deep review of the codebase to remove any partially implemented features (like the functionality tied to the 'Show Analytics) function
- Consolidate or remove all of the .md files created by Cursor (or at least put them in a single folder)
- Use BMAD to simplify the functionality as much as possible
- Need a way to delete original images 

- The 'Variations' preview should allow a user to click the images and view them fully. It should also be easy to see the parameters or presets used to create the image. 
- Buttons on the variation images should have a description on the hover or on the page somewhere. 
- Reevaluate the functionality of viewing saved variations.
    - There should be an option for expanding the image
    - There should be an option for viewing the parameters/presets used to generate the image and set the parameters based on that image (so I can use that preset for generating variations for other images)
    - The icons on the images should be more meaningful 
- The image creation and saving seems to be working reliably but the actual variations that get created are not quite the style that I'm hoping for. I want to perform some parameters sweeps to find out different combinations of parameters and prompts that will create different variation images from the same original image. How would you implement this? 
- Perform cleanup of the IMAGES folder and provide consistency in the saving.
